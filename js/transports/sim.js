// Simulatore di adattatore ELM327 + auto: permette di sviluppare e provare l'app senza auto.
// I dati sono INVENTATI e servono solo a testare l'app. Non rappresentano nessuna auto reale.
import { PIDS } from '../obd/pids.js';

export const SCENARIOS = {
  sano: { label: 'Auto sana', dtcs: [], pending: [], permanent: [], mil: false, ltft: 1.5, stft: 2, vbat: 14.2, jitter: 20, incomplete: [] },
  accensione: {
    label: 'Mancate combustioni + miscela povera', dtcs: ['P0301', 'P0300'], pending: ['P0171'], permanent: [], mil: true,
    ltft: 13, stft: 8, vbat: 14.1, jitter: 160, incomplete: ['catalyst'],
  },
  batteria: {
    label: 'Batteria / alternatore deboli', dtcs: ['P0562'], pending: [], permanent: [], mil: true,
    ltft: 2, stft: 1, vbat: 11.7, jitter: 30, incomplete: [],
  },
  catalizzatore: {
    label: 'Catalizzatore inefficiente', dtcs: ['P0420'], pending: [], permanent: ['P0420'], mil: true,
    ltft: 3, stft: 2, vbat: 14.3, jitter: 25, incomplete: [],
  },
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const b1 = (n) => [clamp(Math.round(n), 0, 255)];
const b2 = (n) => {
  const x = clamp(Math.round(n), 0, 65535);
  return [x >> 8, x & 255];
};
const ENC = {
  0x04: (v) => b1((v * 255) / 100), 0x05: (v) => b1(v + 40), 0x06: (v) => b1((v * 128) / 100 + 128),
  0x07: (v) => b1((v * 128) / 100 + 128), 0x0a: (v) => b1(v / 3), 0x0b: (v) => b1(v), 0x0c: (v) => b2(v * 4),
  0x0d: (v) => b1(v), 0x0e: (v) => b1((v + 64) * 2), 0x0f: (v) => b1(v + 40), 0x10: (v) => b2(v * 100),
  0x11: (v) => b1((v * 255) / 100), 0x14: (v) => [clamp(Math.round(v * 200), 0, 255), 0xff], 0x1f: (v) => b2(v),
  0x21: (v) => b2(v), 0x23: (v) => b2(v / 10), 0x2f: (v) => b1((v * 255) / 100), 0x33: (v) => b1(v),
  0x42: (v) => b2(v * 1000), 0x46: (v) => b1(v + 40), 0x5c: (v) => b1(v + 40),
};

const hex = (bytes) => bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join('');
export const dtcToBytes = (c) => {
  const l = 'PCBU'.indexOf(c[0]);
  return [(l << 6) | (parseInt(c[1], 10) << 4) | parseInt(c[2], 16), parseInt(c.slice(3), 16)];
};

/** Formatta come risposta CAN multi-frame dell'ELM327 (header ATH0, spazi ATS0). */
export function multiFrame(bytes) {
  const lines = [bytes.length.toString(16).toUpperCase().padStart(3, '0')];
  lines.push('0:' + hex(bytes.slice(0, 6)));
  for (let i = 6, n = 1; i < bytes.length; i += 7, n++) lines.push((n % 16).toString(16).toUpperCase() + ':' + hex(bytes.slice(i, i + 7)));
  return lines.join('\r');
}

export class SimTransport {
  constructor(scenario = 'sano') {
    this.sc = SCENARIOS[scenario] || SCENARIOS.sano;
    this.onData = () => {};
    this.vin = 'ZFA31200000SIM001';
  }
  async open() { this.t0 = Date.now(); }
  async close() {}
  async write(s) {
    const cmd = s.replace(/\s+/g, '').toUpperCase();
    setTimeout(() => this.onData(this.respond(cmd) + '\r\r>'), 20 + Math.random() * 30);
  }

  values() {
    const t = (Date.now() - this.t0) / 1000;
    const sc = this.sc;
    const speed = clamp(45 + 40 * Math.sin(t / 9), 0, 130);
    const rpm = clamp(850 + speed * 27 + (Math.random() - 0.5) * 2 * sc.jitter, 0, 7000);
    return {
      0x04: 22 + speed * 0.3, 0x05: Math.min(90, 35 + t * 1.2), 0x06: sc.stft + (Math.random() - 0.5) * 3,
      0x07: sc.ltft, 0x0a: 300, 0x0b: 30 + speed * 0.4, 0x0c: rpm, 0x0d: speed, 0x0e: 12, 0x0f: 24,
      0x10: 2 + speed * 0.15, 0x11: 14 + speed * 0.2, 0x14: 0.1 + 0.8 * Math.abs(Math.sin(t * 2)),
      0x1f: t, 0x21: sc.mil ? 87 : 0, 0x23: 3500, 0x2f: 58, 0x33: 100, 0x42: sc.vbat + (Math.random() - 0.5) * 0.1,
      0x46: 18, 0x5c: Math.min(85, 30 + t * 0.9),
    };
  }

  mask(base) {
    const sup = Object.keys(ENC).map(Number);
    const bytes = [0, 0, 0, 0];
    for (let i = 0; i < 32; i++) if (sup.includes(base + i + 1) || (base === 0 && i + 1 === 1)) bytes[i >> 3] |= 0x80 >> (i % 8);
    if (sup.some((p) => p > base + 32) || (base === 0 && true)) bytes[3] |= 1;
    if (base === 0x60) bytes[3] &= 0xfe;
    return bytes;
  }

  monitorBytes() {
    const sc = this.sc;
    const inc = (n) => (sc.incomplete.includes(n) ? 1 : 0);
    // A: MIL + conteggio | B: misfire/fuel/components supportati e completi | C: supportati | D: incompleti
    const a = (sc.mil ? 0x80 : 0) | sc.dtcs.length;
    const c = 0b01100101; // catalizzatore, EVAP, sonda, riscaldatore sonda... (bit 0,2,5,6)
    const d = inc('catalyst') ? 0b00000001 : 0;
    return [a, 0b00000111, c, d];
  }

  respond(cmd) {
    const sc = this.sc;
    if (cmd === 'ATZ') return 'ELM327 v1.5 (simulatore)';
    if (cmd === 'ATDP') return 'AUTO, ISO 15765-4 (CAN 11/500) [SIMULATO]';
    if (cmd === 'ATRV') return sc.vbat.toFixed(1) + 'V';
    if (cmd.startsWith('AT')) return 'OK';
    const dtcMsg = (svc, list) => {
      if (!list.length) return 'NO DATA';
      const bytes = [svc, ...list.flatMap(dtcToBytes)];
      return bytes.length <= 7 ? hex([...bytes, ...Array(7 - bytes.length).fill(0)]) : multiFrame(bytes);
    };
    if (cmd === '03') return dtcMsg(0x43, sc.dtcs);
    if (cmd === '07') return dtcMsg(0x47, sc.pending);
    if (cmd === '0A') return dtcMsg(0x4a, sc.permanent);
    if (cmd === '0900') return '49004000 0000'.replace(' ', '');
    if (cmd === '0902') return multiFrame([0x49, 0x02, 0x01, ...[...this.vin].map((c) => c.charCodeAt(0))]);
    if (/^01[0-9A-F]{2}$/.test(cmd)) {
      const pid = parseInt(cmd.slice(2), 16);
      if ([0x00, 0x20, 0x40, 0x60].includes(pid)) return '41' + cmd.slice(2) + hex(this.mask(pid));
      if (pid === 0x01) return '4101' + hex(this.monitorBytes());
      const v = this.values()[pid];
      return v != null && ENC[pid] ? '41' + cmd.slice(2) + hex(ENC[pid](v)) : 'NO DATA';
    }
    if (/^02[0-9A-F]{2}00$/.test(cmd)) {
      const pid = parseInt(cmd.slice(2, 4), 16);
      if (!sc.dtcs.length) return 'NO DATA';
      if (pid === 0x02) return '420200' + hex(dtcToBytes(sc.dtcs[0]));
      const frozen = { 0x04: 35, 0x05: 88, 0x06: sc.stft, 0x07: sc.ltft, 0x0b: 38, 0x0c: 2100, 0x0d: 55, 0x0f: 24, 0x11: 20 }[pid];
      return frozen != null ? '42' + cmd.slice(2, 4) + '00' + hex(ENC[pid](frozen)) : 'NO DATA';
    }
    return 'NO DATA';
  }
}

export { PIDS };
