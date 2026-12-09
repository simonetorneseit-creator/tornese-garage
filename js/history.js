// Storico delle letture, salvato solo nel browser di questo dispositivo (localStorage). Niente va online.
export const HISTORY_KEY = 'autoanalyzer.history.v1';
const KEY = HISTORY_KEY;
const SNAP_PIDS = [0x04, 0x05, 0x06, 0x07, 0x42]; // valori poco legati alla guida, adatti al confronto

export function makeSnapshot({ vehicle, vin, simulated, dtcs, monitors, live, findings }) {
  const values = {};
  for (const p of SNAP_PIDS) if (live?.[p] != null) values[p] = live[p];
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    ts: new Date().toISOString(),
    vehicle, vin: vin || null, simulated: !!simulated,
    dtcs: { stored: [...dtcs.stored], pending: [...dtcs.pending], permanent: [...dtcs.permanent] },
    mil: !!monitors?.mil,
    incomplete: (monitors?.monitors || []).filter((m) => !m.complete).map((m) => m.name),
    values,
    findings: (findings || []).filter((f) => f.level === 'warn' || f.level === 'alert').map((f) => f.text),
  };
}

export function loadHistory(storage = localStorage) {
  try { return JSON.parse(storage.getItem(KEY)) || []; } catch (_) { return []; }
}
function save(list, storage) { storage.setItem(KEY, JSON.stringify(list)); }

export function addSnapshot(snap, storage = localStorage) {
  const list = loadHistory(storage);
  list.push(snap);
  save(list, storage);
  return list;
}
export function deleteSnapshot(id, storage = localStorage) {
  const list = loadHistory(storage).filter((s) => s.id !== id);
  save(list, storage);
  return list;
}

const allCodes = (s) => new Set([...s.dtcs.stored, ...s.dtcs.pending, ...s.dtcs.permanent]);

/** Confronta due letture: a = precedente, b = successiva. */
export function compareSnapshots(a, b) {
  const ca = allCodes(a), cb = allCodes(b);
  const diff = [];
  for (const p of Object.keys(b.values)) if (a.values[p] != null) diff.push({ pid: +p, from: a.values[p], to: b.values[p] });
  return {
    newCodes: [...cb].filter((c) => !ca.has(c)),
    goneCodes: [...ca].filter((c) => !cb.has(c)),
    stillCodes: [...cb].filter((c) => ca.has(c)),
    milChanged: a.mil !== b.mil ? { from: a.mil, to: b.mil } : null,
    values: diff,
  };
}
