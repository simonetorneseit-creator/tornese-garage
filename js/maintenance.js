// Manutenzioni: modello dati, importazione sicura da pacchetto JSON, riepiloghi ed esportazione.
// Nessun dato personale e scritto in questo file: i dati stanno nel browser e nei file di importazione locali.
import { SPEC_GROUPS } from './specs.js';

export const MAINT_TYPES = [
  'Olio, filtri e fluidi', 'Pneumatici', 'Freni', 'Distribuzione', 'Frizione e volano', 'Batteria',
  'Luci e tergicristalli', 'Carrozzeria', 'Additivi e rabbocchi', 'Accessori e dispositivi',
  'Pratiche e passaggi', 'Riparazione', 'Altro',
];
/** Suggerimenti per l'elenco a tendina della descrizione. */
export const COMMON_JOBS = [
  'Olio motore', 'Filtro olio', 'Filtro aria', 'Filtro abitacolo', 'Filtro gasolio', 'Candele', 'Liquido freni', 'Liquido raffreddamento',
  'Pastiglie anteriori', 'Pastiglie posteriori', 'Dischi freno', 'Gomme', 'Equilibratura e inversione gomme', 'Cambio gomme stagionale',
  'Batteria', 'Cinghia distribuzione', 'Cinghia servizi', 'Frizione', 'Spazzole tergicristallo', 'Lampadina', 'Tagliando completo', 'Diagnosi / lettura errori',
];
export const ADMIN_ITEMS = ['Bollo auto', 'Assicurazione RCA', 'Revisione'];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const isoOrEmpty = (v) => (ISO.test(String(v ?? '')) && !isNaN(Date.parse(v)) ? String(v) : '');
const kmOrNull = (v) => { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) && n > 0 && n <= 2_000_000 ? Math.round(n) : null; };
const amountOrNull = (v) => { if (v === null || v === undefined || v === '') return null; const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.round(n * 100) / 100 : null; };
export const parseAmount = amountOrNull;

export function newId() { return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

/** Ripulisce un intervento (da file o da modulo): tipi, lunghezze e valori ammessi. */
export function cleanRecord(r, id = newId()) {
  return {
    id,
    date: isoOrEmpty(r.date),
    km: kmOrNull(r.km),
    type: MAINT_TYPES.includes(r.type) ? r.type : 'Altro',
    what: str(r.what, 80),
    by: str(r.by, 60),
    shop: str(r.shop, 80),
    detail: str(r.detail, 120),
    amount: amountOrNull(r.amount),
    note: str(r.note, 300),
    flags: (Array.isArray(r.flags) ? r.flags : []).slice(0, 6).map((f) => str(f, 200)).filter(Boolean),
    src: r.src === 'file' ? 'file' : 'manuale',
    order: Number.isFinite(Number(r.order)) ? Number(r.order) : 0,
  };
}
const key = (r) => [r.date, r.km ?? '', r.what.toUpperCase(), r.amount ?? '', r.shop.toUpperCase()].join('|');

const SPEC_KEYS = new Set(SPEC_GROUPS.flatMap((g) => g.fields).filter((f) => f.src !== 'v').map((f) => f.k));
const SPEC_FIELD = Object.fromEntries(SPEC_GROUPS.flatMap((g) => g.fields).map((f) => [f.k, f]));

/** Controlla la forma del pacchetto di importazione. */
export function validatePackage(pkg, allowedVehicles) {
  if (!pkg || typeof pkg !== 'object' || pkg.app !== 'tornese-garage' || pkg.kind !== 'import-v1') return 'File non riconosciuto (non e un pacchetto di importazione di Tornese Garage).';
  if (!pkg.vehicles || typeof pkg.vehicles !== 'object' || Array.isArray(pkg.vehicles)) return 'Il pacchetto non contiene auto.';
  const names = Object.keys(pkg.vehicles);
  if (!names.length || names.length > 5) return 'Numero di auto non valido.';
  for (const n of names) {
    if (!allowedVehicles.includes(n)) return `Auto sconosciuta nel pacchetto: ${str(n, 60)}.`;
    const v = pkg.vehicles[n];
    if (!v || typeof v !== 'object') return 'Dati auto non validi.';
    for (const k of ['maintenance', 'payments', 'items']) if (v[k] !== undefined && (!Array.isArray(v[k]) || v[k].length > 5000)) return `Elenco "${k}" non valido o troppo grande.`;
  }
  return null;
}

/**
 * Unisce il pacchetto ai dati dell'app SENZA sovrascrivere nulla di gia inserito:
 * campi vuoti riempiti, voci duplicate saltate. Muta `db`; l'invocante salva.
 */
export function applyImport(db, pkg, vehicleDocs) {
  const summary = {};
  for (const [name, p] of Object.entries(pkg.vehicles)) {
    const v = vehicleDocs(db, name);
    const s = { maintenance: 0, payments: 0, duplicates: 0, flagged: 0, spec: [], items: [], fields: [] };
    // dati dell'auto: solo se vuoti
    if (/^[A-Z0-9]{5,10}$/.test(String(p.plate || '')) && !v.plate) { v.plate = p.plate; s.fields.push('targa'); }
    if (isoOrEmpty(p.reg) && !v.reg) { v.reg = p.reg; s.fields.push('immatricolazione'); }
    if (isoOrEmpty(p.lastRev) && !v.lastRev) { v.lastRev = p.lastRev; s.fields.push('ultima revisione'); }
    const km = kmOrNull(p.km);
    if (km && (!v.km || Number(v.km) < km)) { v.km = String(km); s.fields.push('km'); }
    // scheda tecnica
    for (const [k, val] of Object.entries(p.spec || {})) {
      if (!SPEC_KEYS.has(k)) continue;
      const f = SPEC_FIELD[k];
      let x = str(val, f.t === 'textarea' ? 600 : 120);
      if (f.t === 'select' && !f.o.includes(x)) continue;
      if (f.t === 'date' && !ISO.test(x)) continue;
      if (x && !v.spec[k]) { v.spec[k] = x; s.spec.push(k); }
    }
    if (Array.isArray(p.importNotes) && p.importNotes.length && !v.spec.note) {
      const notes = p.importNotes.filter((t) => !/^Intestazione:/.test(t)).map((t) => str(t, 200)).filter(Boolean);
      if (notes.length) { v.spec.note = 'Dal file di importazione: ' + notes.join(' | '); s.spec.push('note'); }
    }
    // scadenze: data solo se vuota
    for (const it of p.items || []) {
      const t = v.items.find((x) => x.label === it.label && ADMIN_ITEMS.includes(it.label));
      if (!t) continue;
      if (isoOrEmpty(it.date) && !t.date) { t.date = it.date; t.notified = null; s.items.push(it.label); }
      if (!t.note && it.note) t.note = str(it.note, 300);
    }
    // pagamenti amministrativi (storico)
    const seenP = new Set(v.payments.map((x) => [x.item, x.paidOn, x.amount].join('|')));
    for (const pay of p.payments || []) {
      if (!ADMIN_ITEMS.includes(pay.item)) continue;
      const amount = /^\d{1,7}([.,]\d{1,2})?$/.test(String(pay.amount ?? '')) ? String(pay.amount).replace('.', ',') : '';
      const rec = { id: 'p' + newId(), item: pay.item, due: '', amount, paidOn: isoOrEmpty(pay.paidOn), note: str(pay.note, 200) };
      const k = [rec.item, rec.paidOn, rec.amount].join('|');
      if (seenP.has(k)) { s.duplicates++; continue; }
      seenP.add(k); v.payments.push(rec); s.payments++;
    }
    // interventi
    const seen = new Set(v.maintenance.map(key));
    for (const raw of p.maintenance || []) {
      const rec = cleanRecord({ ...raw, src: 'file' });
      if (!rec.what) continue;
      if (seen.has(key(rec))) { s.duplicates++; continue; }
      seen.add(key(rec)); v.maintenance.push(rec); s.maintenance++;
      if (rec.flags.length) s.flagged++;
    }
    summary[name] = s;
  }
  return summary;
}

/** Ordina per data (piu recenti prima); senza data in fondo, per km e ordine originale. */
export function sortRecords(list) {
  return [...list].sort((a, b) => {
    if (a.date && b.date && a.date !== b.date) return a.date < b.date ? 1 : -1;
    if (!!a.date !== !!b.date) return a.date ? -1 : 1;
    if ((a.km ?? 0) !== (b.km ?? 0)) return (b.km ?? 0) - (a.km ?? 0);
    return (a.order ?? 0) - (b.order ?? 0);
  });
}

/** Per ogni lavoro (es. "OLIO MOTORE"): l'ultima volta e quanto e passato (km e mesi) rispetto ad oggi. */
export function lastByType(list, currentKm, now = new Date()) {
  const groups = new Map();
  for (const r of sortRecords(list.filter((x) => x.date || x.km))) {
    const k = r.what.toUpperCase().replace(/\s+/g, ' ').trim();
    if (!groups.has(k)) groups.set(k, r);   // sortRecords: il primo e il piu recente
  }
  const rows = [...groups.values()].map((r) => ({
    type: r.type, date: r.date, km: r.km, what: r.what,
    months: r.date ? Math.max(0, Math.round((now - new Date(r.date + 'T12:00:00')) / (30.44 * 86400000))) : null,
    kmSince: r.km && Number(currentKm) ? Math.max(0, Number(currentKm) - r.km) : null,
  }));
  return rows.sort((a, b) => MAINT_TYPES.indexOf(a.type) - MAINT_TYPES.indexOf(b.type) || (a.date < b.date ? 1 : -1));
}

/** Spese per anno: manutenzione dagli interventi, amministrative dai pagamenti registrati. */
export function totalsByYear(maint, payments) {
  const rows = new Map();
  const row = (y) => { if (!rows.has(y)) rows.set(y, { year: y, maint: 0, 'Bollo auto': 0, 'Assicurazione RCA': 0, Revisione: 0 }); return rows.get(y); };
  for (const r of maint) if (r.date && r.amount) row(r.date.slice(0, 4)).maint += r.amount;
  for (const p of payments) {
    const a = amountOrNull(p.amount);
    if (p.paidOn && a && ADMIN_ITEMS.includes(p.item)) row(p.paidOn.slice(0, 4))[p.item] += a;
  }
  return [...rows.values()].sort((a, b) => (a.year < b.year ? 1 : -1)).map((r) => ({ ...r, total: r.maint + r['Bollo auto'] + r['Assicurazione RCA'] + r.Revisione }));
}

const csvCell = (x) => { const s = String(x ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
/** CSV pronto per Excel italiano (separatore ;, decimali con la virgola). */
export function toCsv(list) {
  const head = ['Data', 'Km', 'Tipo', 'Lavoro', 'Dettagli', 'Eseguito da', 'Acquistato presso', 'Importo', 'Note', 'Da verificare'];
  const lines = sortRecords(list).map((r) => [r.date, r.km ?? '', r.type, r.what, r.detail, r.by, r.shop, r.amount === null ? '' : String(r.amount).replace('.', ','), r.note, r.flags.join(' / ')].map(csvCell).join(';'));
  return '﻿' + [head.join(';'), ...lines].join('\r\n');
}
