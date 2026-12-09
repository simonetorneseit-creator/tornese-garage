// Parsing delle risposte testuali dell'ELM327 (con ATH0 e ATS0: niente header, niente spazi).

const ERRORS = [
  'NO DATA', 'UNABLE TO CONNECT', 'CAN ERROR', 'BUS BUSY', 'BUS ERROR', 'DATA ERROR',
  'STOPPED', 'FB ERROR', 'LV RESET', 'ACT ALERT', 'BUFFER FULL', 'ERROR',
];

export function hexToBytes(h) {
  const out = [];
  for (let i = 0; i + 1 < h.length; i += 2) out.push(parseInt(h.slice(i, i + 2), 16));
  return out;
}

/** @returns {{messages:number[][], error:string|null}} */
export function parseResponse(text, cmd = '') {
  const echo = cmd.replace(/\s+/g, '').toUpperCase();
  const lines = text
    .split(/[\r\n]+/)
    .map((s) => s.replace(/\s+/g, '').toUpperCase())
    .filter(Boolean)
    .filter((l) => l !== echo)
    .filter((l) => !l.startsWith('SEARCHING') && !(l.startsWith('BUSINIT') && !l.includes('ERROR')));

  for (const l of lines) {
    if (l === '?') return { messages: [], error: 'Comando non riconosciuto' };
    const e = ERRORS.find((x) => l.startsWith(x.replace(/\s+/g, '')));
    if (e) return { messages: [], error: e };
  }

  const messages = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^[0-9A-F]{3}$/.test(l) && /^[0-9A-F]:/.test(lines[i + 1] || '')) {
      // risposta multi-frame: "014" poi "0:...." "1:...."
      const len = parseInt(l, 16);
      let data = '';
      while (i + 1 < lines.length && /^[0-9A-F]:/.test(lines[i + 1])) {
        data += lines[++i].slice(2);
      }
      messages.push(hexToBytes(data).slice(0, len));
    } else if (/^([0-9A-F]{2})+$/.test(l)) {
      messages.push(hexToBytes(l));
    }
    // altre righe (testo libero) ignorate
  }
  return { messages, error: null };
}
