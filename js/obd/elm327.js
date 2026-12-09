// Client ELM327 (SOLO LETTURA). Parla con un Transport che espone:
//   open(), close(), write(string), onData = (string) => void
import { assertReadOnly } from './safety.js';
import { parseResponse } from './parse.js';
import { PIDS, decodePid, FREEZE_PIDS } from './pids.js';
import { dtcsFromMessage } from './dtc.js';
import { decodeMonitorStatus } from './monitors.js';

export class ObdError extends Error {}

export class Elm327 {
  constructor(transport, { timeoutMs = 5000, onLog = () => {} } = {}) {
    this.t = transport;
    this.timeoutMs = timeoutMs;
    this.onLog = onLog;
    this.buf = '';
    this.waiter = null;
    this.queue = Promise.resolve();
    transport.onData = (chunk) => {
      this.buf += chunk;
      this._check();
    };
  }

  _check() {
    if (!this.waiter) return;
    const idx = this.buf.indexOf('>');
    if (idx < 0) return;
    const w = this.waiter;
    this.waiter = null;
    const text = this.buf.slice(0, idx);
    this.buf = this.buf.slice(idx + 1);
    w(text);
  }

  /** Invia un comando (dopo il controllo di sicurezza) e restituisce il testo grezzo. Comandi serializzati. */
  raw(cmd, timeoutMs = this.timeoutMs) {
    const run = async () => {
      const c = assertReadOnly(cmd);
      this.buf = '';
      this.onLog('→ ' + c);
      const reply = new Promise((resolve, reject) => {
        const to = setTimeout(() => {
          this.waiter = null;
          reject(new ObdError(`Nessuna risposta dall'adattatore a ${c}`));
        }, timeoutMs);
        this.waiter = (t) => {
          clearTimeout(to);
          resolve(t);
        };
      });
      await this.t.write(c + '\r');
      const text = await reply;
      this.onLog('← ' + text.replace(/[\r\n]+/g, ' ').trim());
      return { cmd: c, text };
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => {});
    return next;
  }

  async send(cmd, timeoutMs) {
    const { cmd: c, text } = await this.raw(cmd, timeoutMs);
    return parseResponse(text, c);
  }

  async init() {
    const ver = await this.raw('ATZ', 10000);
    for (const c of ['ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATSP0']) await this.raw(c);
    // Il primo comando OBD avvia la ricerca del protocollo (puo' richiedere diversi secondi).
    const r = await this.send('0100', 20000);
    if (r.error) throw new ObdError(`Auto non raggiungibile (${r.error}). Quadro acceso? Adattatore ben inserito?`);
    const proto = (await this.raw('ATDP')).text.replace(/[\r\n]+/g, ' ').replace(/ATDP/i, '').trim();
    this.supported = await this.readSupportedPids();
    return { version: ver.text.replace(/[\r\n]+/g, ' ').trim(), protocol: proto, supported: this.supported };
  }

  async readSupportedPids() {
    const out = [];
    for (const base of [0x00, 0x20, 0x40, 0x60]) {
      const data = await this.mode01(base);
      if (!data || data.length < 4) break;
      for (let i = 0; i < 32; i++) {
        if (data[Math.floor(i / 8)] & (0x80 >> (i % 8))) out.push(base + i + 1);
      }
      if (!(data[3] & 1)) break; // nessun altro blocco
    }
    return out;
  }

  hex(n) {
    return n.toString(16).toUpperCase().padStart(2, '0');
  }

  /** Servizio 01: restituisce i byte di dati (dopo "41 PID") oppure null. */
  async mode01(pid) {
    const r = await this.send('01' + this.hex(pid));
    if (r.error) return null;
    const m = r.messages.find((x) => x[0] === 0x41 && x[1] === pid);
    return m ? m.slice(2) : null;
  }

  async readPid(pid) {
    const data = await this.mode01(pid);
    return data ? decodePid(pid, data) : null;
  }

  async readMonitorStatus() {
    const data = await this.mode01(0x01);
    return data && data.length >= 4 ? decodeMonitorStatus(data) : null;
  }

  async readDtcs() {
    const get = async (service, reply) => {
      const r = await this.send(service);
      if (r.error === 'NO DATA') return [];
      if (r.error) throw new ObdError(`Lettura codici fallita (${r.error})`);
      const all = new Set();
      for (const m of r.messages) if (m[0] === reply) dtcsFromMessage(m).forEach((c) => all.add(c));
      return [...all];
    };
    return {
      stored: await get('03', 0x43),
      pending: await get('07', 0x47),
      permanent: await get('0A', 0x4a),
    };
  }

  /** Servizio 09 PID 02: VIN (17 caratteri) oppure null. */
  async readVin() {
    const r = await this.send('0902', 8000);
    if (r.error) return null;
    const m = r.messages.find((x) => x[0] === 0x49 && x[1] === 0x02);
    if (!m) return null;
    const text = m
      .slice(3)
      .filter((b) => b >= 0x30 && b < 0x7f)
      .map((b) => String.fromCharCode(b))
      .join('');
    return text.length >= 11 ? text.slice(-17) : null;
  }

  /** Servizio 02: dati congelati al momento del primo guasto. */
  async readFreezeFrame() {
    const dtcR = await this.send('020200');
    if (dtcR.error) return null;
    const m = dtcR.messages.find((x) => x[0] === 0x42 && x[1] === 0x02);
    if (!m || m.length < 5 || (m[3] === 0 && m[4] === 0)) return null;
    const frame = { dtc: dtcsFromMessage([0x42, m[3], m[4]])[0], values: {} };
    for (const pid of FREEZE_PIDS) {
      const r = await this.send('02' + this.hex(pid) + '00');
      const x = r.messages.find((y) => y[0] === 0x42 && y[1] === pid);
      if (x) frame.values[pid] = decodePid(pid, x.slice(3));
    }
    return frame;
  }
}

export { PIDS };
