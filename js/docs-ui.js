// Scheda "Documenti": scadenze con pagamenti, promemoria, checklist, collegamenti ufficiali, backup.
import {
  CHECKLIST, PERIODS, DOCS_KEY, loadDocs, saveDocs, vehicleDocs, itemStatus, newItem, nextRevision, setPaid, renewItem,
  upcoming, collectNotifications, notificationText, toIcs, statusOf,
} from './docs.js';
import { LINKS, BRAND_LINKS, brandOf } from './links.js';
import { HISTORY_KEY, loadHistory } from './history.js';
import { audit, loadAudit } from './audit.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
}
const notifSupported = () => 'Notification' in window;

export function initDocsUI(getVehicle) {
  const out = $('#docsOut');

  function renderAlerts() {
    const list = upcoming(loadDocs(), 30);
    $('#alerts').innerHTML = list.map((u) => {
      const s = statusOf(u.days);
      return `<div class="item ${s.level}"><b>${esc(u.label)}</b> · ${esc(u.vehicle)} · ${esc(u.date)} <span class="chip ${s.level}">${s.label}</span>${u.amount ? ' · ' + esc(u.amount) + ' €' : ''}</div>`;
    }).join('');
    $('[data-tab=docs]').textContent = 'Documenti' + (list.length ? ` ⚠ ${list.length}` : '');
  }

  function linkCard(l) {
    return `<a class="link" href="${esc(l.u)}" target="_blank" rel="noopener noreferrer"><b>${esc(l.t)} ↗</b><span>${esc(l.d)}</span></a>`;
  }

  function notifBlock() {
    if (!notifSupported()) return '<p class="hint">Questo browser non supporta le notifiche: usa il banner in alto e il calendario (.ics).</p>';
    const p = Notification.permission;
    const state = p === 'granted' ? '<span class="chip ok">attive</span>' : p === 'denied' ? '<span class="chip alert">bloccate dal browser</span>' : '<span class="chip info">non attivate</span>';
    return `<div class="hrow">Notifiche del browser: ${state}${p === 'default' ? ' <button id="nAsk">Attiva notifiche</button>' : ''}${p === 'granted' ? ' <button id="nTest">Prova</button>' : ''}</div>
      <p class="hint">Promemoria a 30, 14, 7, 3, 1 giorno dalla scadenza, il giorno stesso e quando e' scaduta (una volta per soglia). Arrivano quando l'app e' aperta o installata e il browser e' in esecuzione. Per avvisi anche a app chiusa, importa il file .ics nel calendario del telefono.</p>`;
  }

  function render() {
    const db = loadDocs();
    const name = getVehicle();
    const v = vehicleDocs(db, name);
    const brand = brandOf(name);
    const total = v.payments.reduce((s, p) => s + (parseFloat(String(p.amount).replace(',', '.')) || 0), 0);

    let h = `<h3>Dati — ${esc(name)}</h3><div class="hrow">
      <label>Targa<input data-v="plate" value="${esc(v.plate)}" maxlength="10" style="width:110px"></label>
      <label>Immatricolazione<input type="date" data-v="reg" value="${esc(v.reg)}"></label>
      <label>Ultima revisione<input type="date" data-v="lastRev" value="${esc(v.lastRev)}"></label>
      <label>Km attuali<input type="number" data-v="km" value="${esc(v.km)}" style="width:110px"></label>
      <button id="dCalc">Calcola prossima revisione</button></div>
      <p class="hint">Il calcolo e' indicativo (prima revisione al 4° anno, poi ogni 2): conferma sul Portale dell'Automobilista. La targa resta solo su questo dispositivo.</p>`;

    h += '<h3>Scadenze e pagamenti</h3>' + v.items.map((it) => {
      const s = itemStatus(it);
      const per = PERIODS.map(([m, l]) => `<option value="${m}" ${+it.period === m ? 'selected' : ''}>${l}</option>`).join('');
      return `<div class="item ${s.level}"><div class="hrow"><b style="min-width:190px">${esc(it.label)}</b>
        <label>Scade il<input type="date" data-f="date" data-id="${esc(it.id)}" value="${esc(it.date)}"></label>
        <label>Importo €<input data-f="amount" data-id="${esc(it.id)}" value="${esc(it.amount)}" inputmode="decimal" style="width:90px" placeholder="0,00"></label>
        <label>Pagamento<select data-f="paid" data-id="${esc(it.id)}"><option value="0" ${it.paid ? '' : 'selected'}>Da pagare</option><option value="1" ${it.paid ? 'selected' : ''}>Pagato</option></select></label>
        <label>Si ripete<select data-f="period" data-id="${esc(it.id)}">${per}</select></label>
        <span class="chip ${s.level}">${s.label}</span></div>
        <div class="hrow" style="margin-top:6px"><input class="grow" data-f="note" data-id="${esc(it.id)}" value="${esc(it.note)}" placeholder="note (es. n. polizza, officina, km)">
        ${it.paid && it.period ? `<button class="small" data-renew="${esc(it.id)}">Rinnova → prossima scadenza</button>` : ''}
        <button class="small" data-rm="${esc(it.id)}">Rimuovi</button></div></div>`;
    }).join('');
    h += '<div class="hrow" style="margin-top:8px"><input id="dNew" placeholder="Nuova scadenza (es. Patente, Telepass)"><button id="dAdd">Aggiungi</button></div>';

    h += '<h3>Promemoria</h3>' + notifBlock();

    h += `<h3>Storico pagamenti</h3>` + (v.payments.length
      ? '<div class="item info">' + [...v.payments].reverse().map((p) => `<div class="hrow"><b style="min-width:190px">${esc(p.item)}</b><span class="grow">scadenza ${esc(p.due || '—')} · pagato il ${esc(p.paidOn)}</span><span>${p.amount ? esc(p.amount) + ' €' : '—'}</span></div>`).join('') +
        `<div class="hrow" style="margin-top:6px"><b class="grow">Totale registrato</b><b>${total.toFixed(2)} €</b></div></div>`
      : '<p class="hint">Nessun pagamento registrato: imposta "Pagato" su una scadenza.</p>');

    h += '<h3>Da avere in auto</h3><div class="hrow" style="gap:6px 22px">' +
      CHECKLIST.map((c, i) => `<label class="chk"><input type="checkbox" data-chk="${i}" ${v.checks[i] ? 'checked' : ''}> ${esc(c)}</label>`).join('') + '</div>';

    h += '<h3>Servizi ufficiali</h3><div class="links">' + LINKS.map(linkCard).join('') + (brand ? BRAND_LINKS[brand].map(linkCard).join('') : '') + '</div>';
    h += '<p class="hint">Si aprono in una nuova scheda. Nessun dato della tua auto viene inviato a questi siti dall\'app.</p>';

    h += `<h3>Backup e calendario</h3><div class="hrow">
      <button id="bkExport">Esporta backup (.json)</button>
      <label class="filebtn">Importa backup<input type="file" id="bkImport" accept=".json,application/json" hidden></label>
      <button id="bkIcs">Scarica scadenze (.ics)</button></div>
      <p class="hint">Il backup contiene storico letture, scadenze e pagamenti: serve anche per spostare i dati su un altro PC.</p>`;
    out.innerHTML = h;
    renderAlerts();
  }

  out.addEventListener('change', (e) => {
    const db = loadDocs();
    const v = vehicleDocs(db, getVehicle());
    const t = e.target;
    const veh = getVehicle();
    if (t.dataset.v) {
      const k = t.dataset.v;
      const nv = k === 'plate' ? t.value.trim().toUpperCase() : t.value;
      audit('docs_field', `${veh} · ${k}: ${v[k] || '—'} → ${nv || '—'}`);
      v[k] = nv;
    } else if (t.dataset.f) {
      const it = v.items.find((x) => x.id === t.dataset.id);
      if (!it) return;
      const f = t.dataset.f;
      if (f === 'paid') {
        audit('payment', `${veh} · ${it.label} · ${t.value === '1' ? 'PAGATO' : 'riportato a "da pagare"'} · scadenza ${it.date || '—'} · importo ${it.amount || '—'} €`);
        setPaid(v, it.id, t.value === '1');
      } else if (f === 'period') { audit('docs_item', `${veh} · ${it.label} · si ripete: ${it.period} → ${t.value} mesi`); it.period = +t.value; }
      else {
        audit('docs_item', `${veh} · ${it.label} · ${f}: ${it[f] || '—'} → ${t.value || '—'}`);
        it[f] = t.value;
        if (f === 'date') it.notified = null; // nuova data: i promemoria ripartono
      }
    } else if (t.dataset.chk != null) v.checks[t.dataset.chk] = t.checked;
    else if (t.id === 'bkImport') { importBackup(t.files[0]); return; }
    else return;
    saveDocs(db);
    render();
  });

  out.addEventListener('click', (e) => {
    const id = e.target.id;
    const db = loadDocs();
    const v = vehicleDocs(db, getVehicle());
    if (id === 'dCalc') {
      const due = nextRevision(v.reg, v.lastRev);
      if (!due) { alert("Inserisci la data di immatricolazione o dell'ultima revisione."); return; }
      const it = v.items.find((x) => x.label === 'Revisione');
      if (it) { audit('docs_item', `${getVehicle()} · Revisione · data calcolata: ${it.date || '—'} → ${due}`); it.date = due; it.paid = false; it.notified = null; }
      saveDocs(db); render();
    } else if (id === 'dAdd') {
      const label = $('#dNew').value.trim();
      if (!label) return;
      v.items.push(newItem(label));
      audit('docs_item_added', `${getVehicle()} · ${label}`);
      saveDocs(db); render();
    } else if (e.target.dataset.rm) {
      if (confirm('Rimuovere questa scadenza? I pagamenti gia registrati restano nello storico.')) { audit('docs_item_removed', `${getVehicle()} · ${(v.items.find((x) => x.id === e.target.dataset.rm) || {}).label}`); v.items = v.items.filter((x) => x.id !== e.target.dataset.rm); saveDocs(db); render(); }
    } else if (e.target.dataset.renew) {
      const it = v.items.find((x) => x.id === e.target.dataset.renew);
      const before = it?.date;
      if (it && renewItem(it)) { audit('docs_item', `${getVehicle()} · ${it.label} · rinnovata: ${before} → ${it.date}`); saveDocs(db); render(); }
    } else if (id === 'nAsk') {
      Notification.requestPermission().then(render);
    } else if (id === 'nTest') {
      new Notification('Tornese Garage', { body: 'Le notifiche funzionano.', icon: 'assets/logo.svg' });
    } else if (id === 'bkExport') {
      audit('backup_export', '');
      const all = { app: 'tornese-garage', version: 1, exportedAt: new Date().toISOString(), history: loadHistory(), docs: db, audit: loadAudit() };
      download(`tornese-garage-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(all, null, 1), 'application/json');
    } else if (id === 'bkIcs') {
      const entries = Object.entries(db).flatMap(([vehicle, x]) => (x.items || []).filter((i) => i.date && !i.paid).map((i) => ({ vehicle, label: i.label, date: i.date })));
      if (!entries.length) { alert('Nessuna scadenza non pagata con data da esportare.'); return; }
      download('tornese-garage-scadenze.ics', toIcs(entries), 'text/calendar');
    }
  });

  function importBackup(file) {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (d.app !== 'tornese-garage' || !Array.isArray(d.history) || typeof d.docs !== 'object' || Array.isArray(d.docs)) throw new Error('formato');
        if (!confirm('Importare il backup? Sostituisce storico, scadenze e pagamenti presenti su questo dispositivo.')) return;
        audit('backup_import', `backup del ${d.exportedAt || 'data sconosciuta'}`);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(d.history));
        localStorage.setItem(DOCS_KEY, JSON.stringify(d.docs));
        window.dispatchEvent(new Event('tg-data-changed'));
        render();
      } catch (_) {
        alert('File di backup non valido.');
      }
    };
    r.readAsText(file);
  }

  // promemoria: all'apertura e poi ogni 30 minuti
  function checkReminders() {
    const db = loadDocs();
    const list = collectNotifications(db);
    if (list.length) saveDocs(db);
    renderAlerts();
    if (list.length && notifSupported() && Notification.permission === 'granted') {
      list.forEach((n) => { const t = notificationText(n); new Notification(t.title, { body: t.body, icon: 'assets/logo.svg' }); });
    }
  }
  checkReminders();
  setInterval(checkReminders, 30 * 60 * 1000);
  return render;
}
