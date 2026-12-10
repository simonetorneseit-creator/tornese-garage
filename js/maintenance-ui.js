// Scheda "Manutenzioni": storico degli interventi, modulo con elenchi a tendina, riepiloghi, importazione ed esportazione.
import {
  MAINT_TYPES, COMMON_JOBS, ADMIN_ITEMS, cleanRecord, sortRecords, lastByType, totalsByYear, toCsv, validatePackage, applyImport, parseAmount,
} from './maintenance.js';
import { loadDocs, saveDocs, vehicleDocs } from './docs.js';
import { audit } from './audit.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const eur = (n) => (n || n === 0 ? n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €' : '—');
const itDate = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');
const today = () => new Date().toISOString().slice(0, 10);
const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

function topValues(list, field, n = 40) {
  const count = new Map();
  for (const r of list) { const v = (r[field] || '').trim(); if (v) count.set(v, (count.get(v) || 0) + 1); }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([v]) => v);
}

export function initMaintUI(getVehicle) {
  const out = $('#maintOut');
  const f = { type: '', year: '', text: '', flagged: false };
  let editId = null;
  let msg = { text: '', err: false };

  function render() {
    const db = loadDocs();
    const name = getVehicle();
    const v = vehicleDocs(db, name);
    const list = v.maintenance;
    const edit = editId ? list.find((r) => r.id === editId) : null;
    const years = [...new Set(list.map((r) => r.date.slice(0, 4)).filter(Boolean))].sort().reverse();
    const shown = sortRecords(list).filter((r) =>
      (!f.type || r.type === f.type) && (!f.year || r.date.startsWith(f.year)) && (!f.flagged || r.flags.length) &&
      (!f.text || [r.what, r.detail, r.by, r.shop, r.note].join(' ').toLowerCase().includes(f.text.toLowerCase())));
    const totMaint = list.reduce((s, r) => s + (r.amount || 0), 0);
    const totAdmin = v.payments.reduce((s, p) => s + (parseAmount(p.amount) || 0), 0);
    const flagged = list.filter((r) => r.flags.length).length;
    const jobs = [...new Set([...COMMON_JOBS, ...topValues(list, 'what', 60)])];

    let h = `<div class="item ok"><div class="hrow"><b class="grow" style="font-size:18px">Manutenzioni — ${esc(name)}</b>
      <span class="chip info">${list.length} interventi</span>
      <span class="chip info">manutenzione ${eur(totMaint)}</span>
      <span class="chip info">bollo, RCA, revisione ${eur(totAdmin)}</span>
      ${flagged ? `<span class="chip warn">${flagged} da verificare</span>` : ''}</div></div>
      <div class="hrow" style="margin-top:8px">
        <label class="filebtn">Importa da file<input type="file" id="mImport" accept=".json,application/json" hidden></label>
        <button id="mCsv">Esporta in Excel (.csv)</button>
        <span class="status ${msg.err ? 'err' : 'ok'}" id="mMsg">${esc(msg.text)}</span></div>`;

    // ultimi interventi per tipo
    const last = lastByType(list, v.km);
    h += '<h3>Ultima volta per lavoro</h3>' + (last.length
      ? `<div class="tablewrap"><table class="audit"><thead><tr><th>Tipo</th><th>Lavoro</th><th>Quando</th><th>Km</th><th>Da allora</th></tr></thead><tbody>${last.map((x) =>
        `<tr><td>${esc(x.type)}</td><td>${esc(x.what)}</td><td>${itDate(x.date)}</td><td>${x.km ?? '—'}</td><td>${[x.kmSince != null ? x.kmSince.toLocaleString('it-IT') + ' km' : '', x.months != null ? x.months + ' mesi' : ''].filter(Boolean).join(' · ') || '—'}</td></tr>`).join('')}</tbody></table></div>
        <p class="hint">${v.km ? `Calcolato sui km attuali (${Number(v.km).toLocaleString('it-IT')}) della scheda Auto.` : 'Inserisci i km attuali nella scheda Auto per vedere i chilometri trascorsi.'}</p>`
      : '<p class="hint">Nessun intervento registrato.</p>');

    // modulo
    const e = edit || { date: today(), km: v.km || '', type: MAINT_TYPES[0], what: '', by: '', shop: '', detail: '', amount: '', note: '' };
    h += `<h3>${edit ? 'Modifica intervento' : 'Nuovo intervento'}</h3>
      <datalist id="dlJobs">${jobs.map((j) => `<option value="${esc(j)}">`).join('')}</datalist>
      <datalist id="dlBy">${topValues(list, 'by').map((j) => `<option value="${esc(j)}">`).join('')}</datalist>
      <datalist id="dlShop">${topValues(list, 'shop').map((j) => `<option value="${esc(j)}">`).join('')}</datalist>
      <div class="hrow" style="align-items:end">
        <label>Data<input type="date" id="mDate" value="${esc(e.date)}"></label>
        <label>Km<input type="number" id="mKm" value="${esc(e.km ?? '')}" style="width:110px"></label>
        <label>Tipo<select id="mType">${MAINT_TYPES.map((t) => `<option ${t === e.type ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <label>Lavoro<input id="mWhat" list="dlJobs" value="${esc(e.what)}" placeholder="es. Olio motore" style="width:200px"></label>
        <label>Dettagli / marca<input id="mDetail" value="${esc(e.detail)}" placeholder="es. Selenia 0W30" style="width:200px"></label>
        <label>Eseguito da<input id="mBy" list="dlBy" value="${esc(e.by)}" style="width:140px"></label>
        <label>Acquistato presso<input id="mShop" list="dlShop" value="${esc(e.shop)}" style="width:150px"></label>
        <label>Importo (euro)<input id="mAmount" inputmode="decimal" value="${esc(e.amount ?? '')}" style="width:100px" placeholder="0,00"></label>
        <label class="grow" style="min-width:200px">Note<input id="mNote" value="${esc(e.note)}"></label>
        <button id="mSave" class="primary">${edit ? 'Salva modifica' : 'Aggiungi'}</button>${edit ? '<button id="mCancel">Annulla</button>' : ''}
      </div>`;

    // filtri ed elenco
    h += `<h3>Storico (${shown.length} di ${list.length})</h3><div class="hrow">
      <label>Tipo<select id="fType"><option value="">Tutti</option>${MAINT_TYPES.map((t) => `<option ${t === f.type ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <label>Anno<select id="fYear"><option value="">Tutti</option>${years.map((y) => `<option ${y === f.year ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
      <label>Cerca<input id="fText" value="${esc(f.text)}" placeholder="olio, gomme, officina..."></label>
      <label class="chk"><input type="checkbox" id="fFlag" ${f.flagged ? 'checked' : ''}> Solo da verificare</label></div>`;
    h += shown.length
      ? `<div class="tablewrap" style="margin-top:8px"><table class="audit"><thead><tr><th>Data</th><th>Km</th><th>Tipo</th><th>Lavoro</th><th>Chi / dove</th><th>Importo</th><th></th></tr></thead><tbody>${shown.map((r) =>
        `<tr${r.flags.length ? ' style="background:rgba(255,176,32,.07)"' : ''}><td>${itDate(r.date)}</td><td>${r.km ?? '—'}</td><td>${esc(r.type)}</td>
         <td><b>${esc(r.what)}</b>${r.detail ? '<br>' + esc(r.detail) : ''}${r.note ? `<br><span class="hint">${esc(r.note)}</span>` : ''}${r.flags.length ? `<br><span class="chip warn" title="${esc(r.flags.join(' / '))}">⚠ ${esc(r.flags.join(' / '))}</span>` : ''}</td>
         <td>${esc([r.by, r.shop].filter(Boolean).join(' · ')) || '—'}</td><td style="white-space:nowrap">${eur(r.amount)}</td>
         <td style="white-space:nowrap">${r.flags.length ? `<button class="small" data-ok="${esc(r.id)}" title="Segna come verificata">✓</button> ` : ''}<button class="small" data-edit="${esc(r.id)}">Modifica</button> <button class="small" data-del="${esc(r.id)}">Elimina</button></td></tr>`).join('')}</tbody></table></div>`
      : '<p class="hint">Nessun intervento con questi filtri.</p>';

    // spese per anno
    const years2 = totalsByYear(list, v.payments);
    h += '<h3>Spese per anno</h3>' + (years2.length
      ? `<div class="tablewrap"><table class="audit"><thead><tr><th>Anno</th><th>Manutenzione</th><th>Bollo</th><th>Assicurazione</th><th>Revisione</th><th>Totale</th></tr></thead><tbody>${years2.map((y) =>
        `<tr><td>${y.year}</td><td>${eur(y.maint)}</td><td>${eur(y['Bollo auto'])}</td><td>${eur(y['Assicurazione RCA'])}</td><td>${eur(y.Revisione)}</td><td><b>${eur(y.total)}</b></td></tr>`).join('')}</tbody></table></div>
        <p class="hint">Gli importi mancanti o illeggibili nel file originale non sono conteggiati: i totali sono per difetto.</p>`
      : '<p class="hint">Nessuna spesa registrata.</p>');
    out.innerHTML = h;
  }

  function say(text, err = false) { msg = { text, err }; }

  out.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'fType') f.type = t.value;
    else if (t.id === 'fYear') f.year = t.value;
    else if (t.id === 'fText') f.text = t.value.trim();
    else if (t.id === 'fFlag') f.flagged = t.checked;
    else if (t.id === 'mImport') { importFile(t.files[0]); return; }
    else return;
    render();
  });

  out.addEventListener('click', (e) => {
    const t = e.target;
    const name = getVehicle();
    const db = loadDocs();
    const v = vehicleDocs(db, name);
    if (t.id === 'mSave') {
      const amountRaw = $('#mAmount').value.trim();
      const amount = amountRaw === '' ? null : parseAmount(amountRaw);
      const date = $('#mDate').value;
      const what = $('#mWhat').value.trim();
      if (!what) { say('Scrivi il lavoro eseguito.', true); return render(); }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { say('Inserisci una data valida.', true); return render(); }
      if (amountRaw !== '' && amount === null) { say('Importo non valido: usa solo cifre, es. 45,50.', true); return render(); }
      const rec = cleanRecord({
        date, km: $('#mKm').value, type: $('#mType').value, what, detail: $('#mDetail').value, by: $('#mBy').value, shop: $('#mShop').value,
        amount, note: $('#mNote').value, src: 'manuale',
      }, editId || undefined);
      if (editId) {
        const i = v.maintenance.findIndex((r) => r.id === editId);
        if (i >= 0) { rec.order = v.maintenance[i].order; rec.src = v.maintenance[i].src; v.maintenance[i] = rec; }
        audit('maintenance_edit', `${name} · ${rec.date} · ${rec.what}${rec.amount != null ? ' · ' + rec.amount + ' euro' : ''}`);
        say('Modifica salvata.');
      } else {
        v.maintenance.push(rec);
        audit('maintenance_add', `${name} · ${rec.date} · ${rec.what}${rec.amount != null ? ' · ' + rec.amount + ' euro' : ''}`);
        // i km dell'intervento aggiornano i km attuali se maggiori
        if (rec.km && Number(v.km || 0) < rec.km) v.km = String(rec.km);
        say('Intervento aggiunto.');
      }
      editId = null;
      saveDocs(db);
      render();
    } else if (t.id === 'mCancel') { editId = null; say(''); render(); }
    else if (t.dataset.edit) { editId = t.dataset.edit; say(''); render(); $('#mWhat')?.scrollIntoView({ block: 'center' }); }
    else if (t.dataset.del) {
      const r = v.maintenance.find((x) => x.id === t.dataset.del);
      if (r && confirm(`Eliminare "${r.what}" del ${itDate(r.date)}?`)) {
        v.maintenance = v.maintenance.filter((x) => x.id !== r.id);
        audit('maintenance_delete', `${name} · ${r.date} · ${r.what}${r.amount != null ? ' · ' + r.amount + ' euro' : ''}`);
        saveDocs(db); say('Intervento eliminato.'); render();
      }
    } else if (t.dataset.ok) {
      const r = v.maintenance.find((x) => x.id === t.dataset.ok);
      if (r) { audit('maintenance_verified', `${name} · ${r.date} · ${r.what} · avvisi: ${r.flags.join(' / ')}`); r.flags = []; saveDocs(db); render(); }
    } else if (t.id === 'mCsv') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([toCsv(v.maintenance)], { type: 'text/csv;charset=utf-8' }));
      a.download = `manutenzioni-${name.replace(/[^A-Za-z0-9]+/g, '-').replace(/-+$/, '')}-${today()}.csv`;
      a.click();
      audit('maintenance_export', `${name} · ${v.maintenance.length} voci`);
    }
  });

  function importFile(file) {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) { say('File troppo grande (massimo 5 MB).', true); return render(); }
    const r = new FileReader();
    r.onload = () => {
      try {
        const pkg = JSON.parse(r.result);
        const allowed = [...$('#vehicle').options].map((o) => o.value || o.text);
        const problem = validatePackage(pkg, allowed);
        if (problem) { say(problem, true); return render(); }
        const db = loadDocs();
        const dry = applyImport(JSON.parse(JSON.stringify(db)), pkg, vehicleDocs);   // prova su una copia
        const lines = Object.entries(dry).map(([n, s]) =>
          `${n}\n  + ${s.maintenance} interventi, + ${s.payments} pagamenti (bollo/RCA/revisione), ${s.duplicates} gia presenti (saltati)\n  ${s.flagged} voci da verificare; scheda Auto: ${s.spec.length} campi compilati; scadenze impostate: ${s.items.join(', ') || 'nessuna'}`);
        if (!confirm('Importare questi dati?\n\n' + lines.join('\n\n') + '\n\nNon viene sovrascritto nulla di gia inserito. I dati restano su questo dispositivo.')) { say('Importazione annullata.'); return render(); }
        const real = applyImport(db, pkg, vehicleDocs);
        saveDocs(db);
        const tot = Object.values(real).reduce((a, s) => ({ m: a.m + s.maintenance, p: a.p + s.payments }), { m: 0, p: 0 });
        audit('maintenance_import', `${Object.keys(real).join(' + ')}: +${tot.m} interventi, +${tot.p} pagamenti da ${(pkg.sources || []).join(', ').slice(0, 150)}`);
        say(`Importati ${tot.m} interventi e ${tot.p} pagamenti.`);
        window.dispatchEvent(new Event('tg-data-changed'));
        render();
      } catch (_) {
        say('File non valido: non e un JSON leggibile.', true);
        render();
      }
    };
    r.readAsText(file);
  }

  return render;
}
