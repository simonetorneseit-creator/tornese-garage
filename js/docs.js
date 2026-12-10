// Scadenze, pagamenti e promemoria per auto. Dati salvati SOLO nel browser di questo dispositivo (localStorage):
// targa e dati personali non vengono mai inviati a nessun servizio e non finiscono in nessun link.
export const DOCS_KEY = 'autoanalyzer.docs.v1';

// period = ogni quanti mesi si ripete (0 = non si ripete)
export const DEFAULT_ITEMS = [
  { label: 'Bollo auto', period: 12 },
  { label: 'Assicurazione RCA', period: 12 },
  { label: 'Revisione', period: 24 },
  { label: 'Tagliando', period: 12 },
  { label: 'Distribuzione (cinghia/catena)', period: 0 },
  { label: 'Gomme (cambio stagionale)', period: 6 },
];
export const PERIODS = [[0, 'Non si ripete'], [6, 'Ogni 6 mesi'], [12, 'Ogni anno'], [24, 'Ogni 2 anni'], [60, 'Ogni 5 anni']];
export const CHECKLIST = [
  'Carta di circolazione',
  'Patente valida',
  'Certificato/polizza assicurativa (anche digitale)',
  'Modulo CAI (constatazione amichevole)',
  'Triangolo di emergenza',
  'Giubbetto retroriflettente',
  'Ruotino o kit gonfiaggio / chiave ruote',
];
/** Soglie (giorni alla scadenza) a cui scatta un promemoria; -1 = scaduta. */
export const THRESHOLDS = [30, 14, 7, 3, 1, 0, -1];

const pad = (n) => String(n).padStart(2, '0');
const parse = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
};
const fmt = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

/** Giorni da oggi alla data "AAAA-MM-GG" (negativo = scaduta). null se la data manca. */
export function daysUntil(dateStr, now = new Date()) {
  const p = parse(dateStr);
  if (!p) return null;
  const t = Date.UTC(p.y, p.m - 1, p.d);
  const n = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((t - n) / 86400000);
}

/** Aggiunge mesi a una data (se il giorno non esiste nel mese di arrivo, usa l'ultimo giorno). */
export function addMonths(dateStr, months) {
  const p = parse(dateStr);
  if (!p) return null;
  const total = p.y * 12 + (p.m - 1) + months;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return fmt(y, m, Math.min(p.d, last));
}

export function statusOf(days) {
  if (days == null) return { level: 'info', label: 'da impostare' };
  if (days < 0) return { level: 'alert', label: `scaduta da ${-days} g` };
  if (days === 0) return { level: 'alert', label: 'scade oggi' };
  if (days <= 30) return { level: 'warn', label: `tra ${days} g` };
  if (days <= 60) return { level: 'info', label: `tra ${days} g` };
  return { level: 'ok', label: `tra ${days} g` };
}

/** Stato di una scadenza tenendo conto del pagamento. */
export function itemStatus(it, now = new Date()) {
  if (it.paid) return { level: 'ok', label: 'pagato' };
  return statusOf(daysUntil(it.date, now));
}

/**
 * Prossima revisione INDICATIVA per un'auto privata italiana: la prima entro la fine del mese di
 * immatricolazione del 4° anno, poi ogni 2 anni dalla revisione precedente. Verifica sempre sul Portale dell'Automobilista.
 */
export function nextRevision(regDate, lastRevDate) {
  const last = parse(lastRevDate);
  const reg = parse(regDate);
  const base = last ? { y: last.y + 2, m: last.m } : reg ? { y: reg.y + 4, m: reg.m } : null;
  if (!base) return null;
  const lastDay = new Date(Date.UTC(base.y, base.m, 0)).getUTCDate();
  return fmt(base.y, base.m, lastDay);
}

export function loadDocs(storage = localStorage) {
  try {
    const d = JSON.parse(storage.getItem(DOCS_KEY));
    return d && typeof d === 'object' && !Array.isArray(d) ? d : {};
  } catch (_) {
    return {};
  }
}
export function saveDocs(db, storage = localStorage) {
  storage.setItem(DOCS_KEY, JSON.stringify(db));
}

export function newItem(label, period = 0, id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)) {
  return { id, label, date: '', note: '', amount: '', paid: false, paidOn: '', period, notified: null };
}
function normItem(it) {
  return { amount: '', paid: false, paidOn: '', period: 0, notified: null, note: '', date: '', ...it };
}
export function vehicleDocs(db, vehicle) {
  if (!db[vehicle]) {
    db[vehicle] = { plate: '', reg: '', lastRev: '', km: '', items: DEFAULT_ITEMS.map((d, i) => newItem(d.label, d.period, 'd' + i)), checks: {}, payments: [] };
  }
  const v = db[vehicle];
  v.items = (v.items || []).map(normItem);
  v.payments ||= [];
  v.spec ||= {};
  v.myLinks ||= [];
  v.maintenance ||= [];
  v.checks ||= {};
  return v;
}

/** Imposta lo stato pagato/da pagare; quando si paga registra il pagamento nello storico. */
export function setPaid(v, id, paid, today = new Date().toISOString().slice(0, 10)) {
  const it = v.items.find((x) => x.id === id);
  if (!it || it.paid === paid) return;
  it.paid = paid;
  if (paid) {
    it.paidOn = today;
    v.payments.push({ id: 'p' + Date.now().toString(36), item: it.label, due: it.date, amount: it.amount, paidOn: today });
  } else {
    it.paidOn = '';
    // annulla l'ultima registrazione dello stesso pagamento
    const i = v.payments.map((p) => p.item + '|' + p.due).lastIndexOf(it.label + '|' + it.date);
    if (i >= 0) v.payments.splice(i, 1);
  }
}

/** Passa alla scadenza successiva (usa "si ripete"): nuova data, torna "da pagare". */
export function renewItem(it) {
  if (!it.period || !it.date) return false;
  it.date = addMonths(it.date, it.period);
  it.paid = false;
  it.paidOn = '';
  it.notified = null;
  return true;
}

/** Scadenze non pagate entro `withinDays` giorni (comprese le scadute), ordinate per urgenza. */
export function upcoming(db, withinDays = 60, now = new Date()) {
  const out = [];
  for (const [vehicle, v] of Object.entries(db)) {
    for (const raw of v.items || []) {
      const it = normItem(raw);
      if (it.paid) continue;
      const days = daysUntil(it.date, now);
      if (days != null && days <= withinDays) out.push({ vehicle, label: it.label, date: it.date, days, amount: it.amount });
    }
  }
  return out.sort((a, b) => a.days - b.days);
}

/** Promemoria da mostrare ora: uno per ogni soglia superata, una sola volta. Aggiorna it.notified (poi salvare db). */
export function collectNotifications(db, now = new Date()) {
  const out = [];
  for (const [vehicle, v] of Object.entries(db)) {
    v.items = (v.items || []).map(normItem);
    for (const it of v.items) {
      if (it.paid) continue;
      const days = daysUntil(it.date, now);
      if (days == null) continue;
      const hit = THRESHOLDS.filter((t) => days <= t);
      if (!hit.length) continue;
      const t = Math.min(...hit);
      if (it.notified === t) continue;
      it.notified = t;
      out.push({ vehicle, label: it.label, date: it.date, days, amount: it.amount });
    }
  }
  return out;
}

export function notificationText(n) {
  const when = n.days < 0 ? `scaduta da ${-n.days} giorni` : n.days === 0 ? 'scade oggi' : n.days === 1 ? 'scade domani' : `scade tra ${n.days} giorni`;
  return { title: `${n.label} — ${n.vehicle}`, body: `${when} (${n.date})${n.amount ? ' · importo ' + n.amount + ' €' : ''}` };
}

/** File calendario .ics (evento giornata intera + promemoria 14 giorni prima). Salta le scadenze gia pagate. */
export function toIcs(entries, now = new Date()) {
  const esc = (s) => String(s).replace(/([,;\\])/g, '\\$1');
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tornese Garage//IT', 'CALSCALE:GREGORIAN'];
  entries.forEach((e, i) => {
    const p = parse(e.date);
    if (!p) return;
    const d = `${p.y}${pad(p.m)}${pad(p.d)}`;
    lines.push('BEGIN:VEVENT', `UID:tg-${d}-${i}@tornese-garage`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`,
      `SUMMARY:${esc(`${e.label} — ${e.vehicle}`)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Scadenza in arrivo', 'TRIGGER:-P14D', 'END:VALARM', 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
