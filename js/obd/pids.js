// PID standard SAE J1979 (servizio 01) e relative formule di decodifica.
// dec riceve i byte A, B, ... della risposta.

export const PIDS = {
  0x04: { name: 'Carico motore', unit: '%', len: 1, digits: 0, min: 0, max: 100, dec: (a) => (a * 100) / 255 },
  0x05: { name: 'Temp. liquido raffreddamento', unit: '°C', len: 1, digits: 0, min: -40, max: 130, dec: (a) => a - 40 },
  0x06: { name: 'Correzione carburante breve (banco 1)', unit: '%', len: 1, digits: 1, min: -25, max: 25, dec: (a) => ((a - 128) * 100) / 128 },
  0x07: { name: 'Correzione carburante lunga (banco 1)', unit: '%', len: 1, digits: 1, min: -25, max: 25, dec: (a) => ((a - 128) * 100) / 128 },
  0x0a: { name: 'Pressione carburante', unit: 'kPa', len: 1, digits: 0, min: 0, max: 765, dec: (a) => a * 3 },
  0x0b: { name: 'Pressione collettore (MAP)', unit: 'kPa', len: 1, digits: 0, min: 0, max: 255, dec: (a) => a },
  0x0c: { name: 'Giri motore', unit: 'giri/min', len: 2, digits: 0, min: 0, max: 7000, dec: (a, b) => (256 * a + b) / 4 },
  0x0d: { name: 'Velocita', unit: 'km/h', len: 1, digits: 0, min: 0, max: 200, dec: (a) => a },
  0x0e: { name: 'Anticipo accensione', unit: '°', len: 1, digits: 1, min: -64, max: 64, dec: (a) => a / 2 - 64 },
  0x0f: { name: 'Temp. aria aspirata', unit: '°C', len: 1, digits: 0, min: -40, max: 100, dec: (a) => a - 40 },
  0x10: { name: 'Flusso aria (MAF)', unit: 'g/s', len: 2, digits: 2, min: 0, max: 100, dec: (a, b) => (256 * a + b) / 100 },
  0x11: { name: 'Posizione farfalla', unit: '%', len: 1, digits: 0, min: 0, max: 100, dec: (a) => (a * 100) / 255 },
  0x14: { name: 'Sonda lambda B1S2 (tensione)', unit: 'V', len: 2, digits: 2, min: 0, max: 1.275, dec: (a) => a / 200 },
  0x1f: { name: 'Tempo motore acceso', unit: 's', len: 2, digits: 0, min: 0, max: 65535, dec: (a, b) => 256 * a + b },
  0x21: { name: 'Distanza con spia MIL accesa', unit: 'km', len: 2, digits: 0, min: 0, max: 65535, dec: (a, b) => 256 * a + b },
  0x23: { name: 'Pressione rail carburante', unit: 'kPa', len: 2, digits: 0, min: 0, max: 655350, dec: (a, b) => 10 * (256 * a + b) },
  0x2f: { name: 'Livello carburante', unit: '%', len: 1, digits: 0, min: 0, max: 100, dec: (a) => (a * 100) / 255 },
  0x33: { name: 'Pressione barometrica', unit: 'kPa', len: 1, digits: 0, min: 0, max: 255, dec: (a) => a },
  0x42: { name: 'Tensione centralina/batteria', unit: 'V', len: 2, digits: 2, min: 0, max: 16, dec: (a, b) => (256 * a + b) / 1000 },
  0x46: { name: 'Temp. aria esterna', unit: '°C', len: 1, digits: 0, min: -40, max: 60, dec: (a) => a - 40 },
  0x5c: { name: 'Temp. olio motore', unit: '°C', len: 1, digits: 0, min: -40, max: 150, dec: (a) => a - 40 },
};

/** PID visualizzati nella dashboard live, in ordine. */
export const LIVE_ORDER = [0x0c, 0x0d, 0x05, 0x04, 0x11, 0x42, 0x06, 0x07, 0x0b, 0x10, 0x0f, 0x0e, 0x14, 0x5c, 0x2f, 0x46, 0x33, 0x0a, 0x23, 0x1f, 0x21];

/** PID richiesti anche nel freeze frame (servizio 02). */
export const FREEZE_PIDS = [0x04, 0x05, 0x06, 0x07, 0x0b, 0x0c, 0x0d, 0x0f, 0x11];

export function decodePid(pid, bytes) {
  const d = PIDS[pid];
  if (!d || bytes.length < d.len) return null;
  return d.dec(...bytes);
}

export function formatValue(pid, v) {
  const d = PIDS[pid];
  if (v == null || !d) return '—';
  return v.toFixed(d.digits);
}
