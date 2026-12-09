// Registro delle attivita (chi, cosa, quando). Ogni voce contiene l'impronta (SHA-256) della precedente:
// se qualcuno modifica o cancella una voce nel mezzo, la verifica della catena lo rileva.
// LIMITE ONESTO: il registro e' nel browser di questo PC. Chi ha accesso al PC puo' cancellarlo del tutto
// o troncarne la fine senza che la catena se ne accorga: per questo il backup lo include e va archiviato altrove.
import { sha256Hex } from './security.js';

export const AUDIT_KEY = 'tg.audit.v1';
export const USER_KEY = 'tg.user';

export const currentUser = () => sessionStorage.getItem(USER_KEY) || '(nessuno)';

export function loadAudit(storage = localStorage) {
  try {
    const a = JSON.parse(storage.getItem(AUDIT_KEY));
    return Array.isArray(a) ? a : [];
  } catch (_) {
    return [];
  }
}

const digest = (e) => sha256Hex([e.prev, e.seq, e.ts, e.user, e.action, e.detail].join('|'));

let queue = Promise.resolve();
/** Aggiunge una voce al registro (accodate, per non perderne con scritture ravvicinate). */
export function audit(action, detail = '', user = currentUser(), storage = localStorage) {
  queue = queue
    .then(async () => {
      const list = loadAudit(storage);
      const e = {
        seq: list.length + 1,
        ts: new Date().toISOString(),
        user,
        action,
        detail: String(detail).slice(0, 500),
        prev: list.length ? list[list.length - 1].hash : 'GENESIS',
      };
      e.hash = await digest(e);
      list.push(e);
      storage.setItem(AUDIT_KEY, JSON.stringify(list));
    })
    .catch((err) => console.warn('Registro non scritto', err));
  return queue;
}

/** Controlla la catena: {ok:true,count} oppure {ok:false,brokenAt:numero voce}. */
export async function verifyChain(list = loadAudit()) {
  let prev = 'GENESIS';
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.prev !== prev || e.seq !== i + 1 || (await digest(e)) !== e.hash) return { ok: false, brokenAt: i + 1 };
    prev = e.hash;
  }
  return { ok: true, count: list.length };
}
