// Controllo di integrita dei file: confronta l'impronta SHA-256 di ogni file scaricato con integrity.json
// (generato da scripts/make-integrity.ps1). Rileva file corrotti, modificati a meta o sostituiti nella cache.
// LIMITE ONESTO: chi puo' scrivere sul sito/repository puo' cambiare anche integrity.json. La difesa vera
// e' proteggere l'account che pubblica l'app (2FA, nessun altro con permessi di scrittura).
import { sha256Hex } from './security.js';

export async function verifyIntegrity() {
  let manifest;
  try {
    const r = await fetch('integrity.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('assente');
    manifest = await r.json();
  } catch (_) {
    return { state: 'missing' };
  }
  const changed = [];
  for (const [path, expected] of Object.entries(manifest.files || {})) {
    try {
      const r = await fetch(path, { cache: 'no-store' });
      const h = await sha256Hex(new Uint8Array(await r.arrayBuffer()));
      if (h !== expected) changed.push(path);
    } catch (_) {
      changed.push(path + ' (non raggiungibile)');
    }
  }
  return { state: changed.length ? 'mismatch' : 'ok', changed, n: Object.keys(manifest.files || {}).length, version: manifest.version };
}
