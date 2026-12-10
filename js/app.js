import { Elm327 } from './obd/elm327.js';
import { PIDS, LIVE_ORDER, formatValue } from './obd/pids.js';
import { describeDtc } from './obd/dtc.js';
import { analyze } from './analysis.js';
import { initDocsUI } from './docs-ui.js';
import { initAutoUI } from './auto-ui.js';
import { initMaintUI } from './maintenance-ui.js';
import { APP_VERSION } from './version.js';
import { initGate } from './gate.js';
import { initConfigUI } from './config-ui.js';
import { audit, currentUser, loadAudit } from './audit.js';
import { securityNotices } from './notices.js';
import { loadProfiles, PROFILES } from './profiles.js';
import { makeSnapshot, loadHistory, addSnapshot, deleteSnapshot, compareSnapshots } from './history.js';
import { SimTransport, SCENARIOS } from './transports/sim.js';
import { WebSerialTransport } from './transports/webserial.js';
import { WebBleTransport } from './transports/webble.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const S = { obd: null, transport: null, polling: false, live: {}, stats: {}, dtcs: null, monitors: null, vin: null, freeze: null, supported: [], info: null, log: [] };

// ---- interfaccia di base
for (const [k, v] of Object.entries(SCENARIOS)) $('#scenario').add(new Option(v.label, k));
$('#vehicle').value = localStorage.getItem('vehicle') || $('#vehicle').value;
$('#ver').textContent = 'Tornese Garage v' + APP_VERSION;
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker non registrato', e));
}
const renderDocs = initDocsUI(() => $('#vehicle').value);
const renderAuto = initAutoUI(() => $('#vehicle').value);
const renderMaint = initMaintUI(() => $('#vehicle').value);
$('#vehicle').onchange = () => { localStorage.setItem('vehicle', $('#vehicle').value); renderHistory(); renderDocs(); renderAuto(); renderMaint(); };
window.addEventListener('tg-data-changed', () => { renderHistory(); renderAuto(); renderMaint(); });
$('#kind').onchange = () => {
  $('#scLabel').hidden = $('#kind').value !== 'sim';
  $('#baudLabel').hidden = $('#kind').value !== 'serial';
};
function showTab(name) {
  document.querySelectorAll('#tabs button').forEach((x) => x.classList.toggle('active', x.dataset.tab === name));
  document.querySelectorAll('.tab').forEach((t) => (t.hidden = t.id !== 'tab-' + name));
  if (name === 'report') $('#reportOut').textContent = buildReport();
  if (name === 'history') renderHistory();
  if (name === 'docs') renderDocs();
  if (name === 'auto') renderAuto();
  if (name === 'maint') renderMaint();
  if (name === 'config') cfg.renderConfig();
  if (name === 'audit') cfg.renderAudit();
}
document.querySelectorAll('#tabs button').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
$('#btnPrint').onclick = () => window.print();

// ---- accesso del pilota, configurazione e registro
const cfg = initConfigUI({
  goTo: showTab,
  setVehicle: (v) => { $('#vehicle').value = v; $('#vehicle').onchange(); },
});
function applyUser(name, fresh) {
  $('#who').textContent = 'Pilota: ' + name;
  const p = loadProfiles()[name];
  if (p?.vehicle && [...$('#vehicle').options].some((o) => o.value === p.vehicle)) { $('#vehicle').value = p.vehicle; localStorage.setItem('vehicle', p.vehicle); renderHistory(); }
  renderDocs(); // aggiorna anche il banner delle scadenze
  if (fresh) {
    renderNotices(name);
    showTab(p?.openApp ? 'live' : 'config');
  }
}
/** Avvisi di sicurezza: cosa e' successo dall'ultimo accesso di questo pilota. */
function renderNotices(name) {
  const box = $('#secNotes');
  box.replaceChildren();
  for (const n of securityNotices(loadAudit(), name)) {
    const d = document.createElement('div');
    d.className = 'item ' + n.level;
    d.textContent = '🔒 ' + n.text;
    box.append(d);
  }
}
const gate = initGate(applyUser);
/** Esci: scollega l'auto, svuota dallo schermo i dati letti e torna alla scelta del pilota. */
async function logout(reason = '') {
  await audit('logout', reason);
  if (S.obd) await disconnect();
  Object.assign(S, { live: {}, stats: {}, dtcs: null, monitors: null, vin: null, freeze: null, supported: [], info: null, log: [] });
  $('#liveGrid').innerHTML = '<p class="hint">Connetti per vedere i dati.</p>';
  for (const id of ['#dtcOut', '#monOut', '#anaOut']) $(id).innerHTML = '<p class="hint">Nessuna lettura ancora.</p>';
  for (const id of ['#histOut', '#autoOut', '#maintOut', '#docsOut', '#configOut', '#auditOut', '#alerts', '#secNotes']) $(id).innerHTML = '';
  for (const id of ['#reportOut', '#logOut']) $(id).textContent = '';
  setStatus('Non connesso');
  $('#who').textContent = '—';
  gate.show();
}
$('#btnSwitch').onclick = () => logout();

// Blocco automatico: dopo 10 minuti senza uso (mouse, tastiera, tocco) l'app si chiude e chiede di nuovo pilota/PIN.
// Se l'auto e' collegata e sta leggendo i dati non si blocca, per non interrompere una misura in corso.
const IDLE_MS = 10 * 60 * 1000;
let lastActive = Date.now();
for (const ev of ['pointerdown', 'keydown', 'touchstart', 'wheel']) window.addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true });
setInterval(() => {
  if (!PROFILES.includes(currentUser()) || S.obd) return;
  if (Date.now() - lastActive > IDLE_MS) logout('blocco automatico: 10 minuti senza attivita');
}, 15000);
const sessionUser = currentUser();
if (PROFILES.includes(sessionUser)) applyUser(sessionUser, false);
else gate.show();
if (window.top !== window.self) document.body.textContent = 'Questa app non puo\' essere aperta dentro un altro sito.'; // anti-clickjacking

function setStatus(text, cls = '') {
  const el = $('#status');
  el.textContent = text;
  el.className = 'status ' + cls;
}
function log(line) {
  S.log.push(new Date().toLocaleTimeString() + ' ' + line);
  if (S.log.length > 500) S.log.shift();
  $('#logOut').textContent = S.log.join('\n');
}

// ---- connessione
$('#btnConnect').onclick = async () => {
  const kind = $('#kind').value;
  $('#btnConnect').disabled = true;
  try {
    setStatus('Connessione…');
    S.transport = kind === 'sim' ? new SimTransport($('#scenario').value) : kind === 'serial' ? new WebSerialTransport(+$('#baud').value) : new WebBleTransport();
    await S.transport.open();
    S.obd = new Elm327(S.transport, { onLog: log });
    S.info = await S.obd.init();
    S.supported = S.info.supported;
    S.vin = await S.obd.readVin().catch(() => null);
    setStatus(`Connesso${S.vin ? ' · VIN ' + S.vin : ''}`, 'ok');
    audit('connect', `${$('#vehicle').value} via ${$('#kind').selectedOptions[0].text}${S.vin ? ' · VIN ' + S.vin : ''}`);
    $('#btnConnect').hidden = true;
    $('#btnDisconnect').hidden = false;
    buildTiles();
    await readAll();
    S.polling = true;
    pollLoop();
  } catch (e) {
    setStatus('Errore: ' + e.message, 'err');
    log('ERRORE ' + e.message);
    audit('connect_failed', e.message);
    await disconnect(true);
  } finally {
    $('#btnConnect').disabled = false;
  }
};
$('#btnDisconnect').onclick = () => disconnect();

async function disconnect(keepStatus = false) {
  if (S.obd) audit('disconnect', '');
  S.polling = false;
  try { await S.transport?.close(); } catch (_) {}
  S.transport = S.obd = null;
  $('#btnConnect').hidden = false;
  $('#btnDisconnect').hidden = true;
  if (!keepStatus) setStatus('Non connesso');
}

// ---- dati live
function livePids() {
  return LIVE_ORDER.filter((p) => S.supported.includes(p) && PIDS[p]);
}
function buildTiles() {
  $('#liveGrid').innerHTML = livePids()
    .map((p) => `<div class="tile" id="t${p}"><div class="n">${esc(PIDS[p].name)}</div><div><span class="v">—</span><span class="u">${esc(PIDS[p].unit)}</span></div><div class="bar"><i style="width:0"></i></div><div class="s"></div></div>`)
    .join('') || '<p class="hint">Nessun dato live supportato dall\'auto.</p>';
}
function updateTile(pid, v) {
  const d = PIDS[pid];
  const st = (S.stats[pid] ||= { min: v, max: v });
  st.min = Math.min(st.min, v);
  st.max = Math.max(st.max, v);
  const t = $('#t' + pid);
  if (!t) return;
  t.querySelector('.v').textContent = formatValue(pid, v);
  t.querySelector('i').style.width = Math.max(0, Math.min(100, ((v - d.min) / (d.max - d.min)) * 100)) + '%';
  t.querySelector('.s').textContent = `min ${formatValue(pid, st.min)} · max ${formatValue(pid, st.max)}`;
}
async function pollLoop() {
  let fails = 0;
  while (S.polling && S.obd) {
    for (const p of livePids()) {
      if (!S.polling) return;
      try {
        const v = await S.obd.readPid(p);
        if (v != null) { S.live[p] = v; updateTile(p, v); }
        fails = 0;
      } catch (e) {
        if (++fails >= 3) {
          setStatus('Connessione persa: ' + e.message, 'err');
          await disconnect(true);
          return;
        }
      }
    }
    renderAnalysis();
  }
}

// ---- codici, prontezza, analisi
async function readAll() {
  S.dtcs = await S.obd.readDtcs();
  S.monitors = await S.obd.readMonitorStatus();
  S.freeze = S.dtcs.stored.length ? await S.obd.readFreezeFrame().catch(() => null) : null;
  const all = [...S.dtcs.stored, ...S.dtcs.pending, ...S.dtcs.permanent];
  audit('read_dtcs', `${$('#vehicle').value}: ${all.length ? [...new Set(all)].join(', ') : 'nessun codice'} · MIL ${S.monitors?.mil ? 'accesa' : 'spenta'}`);
  renderDtcs();
  renderMonitors();
  renderAnalysis();
}
$('#btnReadDtc').onclick = async () => {
  if (!S.obd) return setStatus('Connetti prima', 'err');
  try { await readAll(); } catch (e) { setStatus('Errore: ' + e.message, 'err'); }
};

function dtcBlock(title, list) {
  if (!list.length) return `<h3>${title}</h3><p class="hint">Nessuno.</p>`;
  return `<h3>${title}</h3>` + list.map((c) => {
    const d = describeDtc(c);
    return `<div class="item ${d.known ? 'warn' : 'info'}"><span class="code">${esc(c)}</span>${esc(d.text)}</div>`;
  }).join('');
}
function renderDtcs() {
  const d = S.dtcs;
  let html = dtcBlock('Memorizzati (confermati)', d.stored) + dtcBlock('In attesa (non ancora confermati)', d.pending) + dtcBlock('Permanenti', d.permanent);
  if (S.freeze) {
    html += '<h3>Dati congelati al guasto ' + esc(S.freeze.dtc) + '</h3><div class="item info">' +
      Object.entries(S.freeze.values).map(([p, v]) => `${esc(PIDS[p].name)}: <b>${formatValue(+p, v)}</b> ${esc(PIDS[p].unit)}`).join('<br>') + '</div>';
  }
  $('#dtcOut').innerHTML = html;
}
function renderMonitors() {
  const m = S.monitors;
  if (!m) { $('#monOut').innerHTML = '<p class="hint">Non disponibile.</p>'; return; }
  $('#monOut').innerHTML =
    `<div class="item ${m.mil ? 'warn' : 'ok'}">Spia motore (MIL): <b>${m.mil ? 'ACCESA' : 'spenta'}</b> · codici confermati: <b>${m.dtcCount}</b></div>` +
    '<h3>Test di prontezza emissioni</h3>' +
    m.monitors.map((x) => `<div class="item ${x.complete ? 'ok' : 'info'}">${esc(x.name)}: ${x.complete ? 'completato' : 'NON completato'}</div>`).join('');
}
function currentAnalysis() {
  return analyze({ dtcs: S.dtcs, live: S.live, monitors: S.monitors, freeze: S.freeze });
}
function renderAnalysis() {
  if (!S.dtcs) return;
  $('#anaOut').innerHTML = currentAnalysis().map((f) => `<div class="item ${f.level}">${esc(f.text)}</div>`).join('');
}

// ---- storico
const fmtDate = (iso) => new Date(iso).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });
let cmpA = null, cmpB = null;

$('#btnSave').onclick = () => {
  if (!S.dtcs) { $('#histNote').textContent = 'Nessuna lettura da salvare: connetti prima.'; return; }
  addSnapshot(makeSnapshot({
    vehicle: $('#vehicle').value, vin: S.vin, simulated: S.transport instanceof SimTransport,
    dtcs: S.dtcs, monitors: S.monitors, live: S.live, findings: currentAnalysis(),
  }));
  audit('snapshot_saved', $('#vehicle').value);
  $('#histNote').textContent = 'Lettura salvata.';
  cmpA = cmpB = null; // dopo un salvataggio confronta le due letture piu recenti
  renderHistory();
};

function renderHistory() {
  const veh = $('#vehicle').value;
  const list = loadHistory().filter((s) => s.vehicle === veh).sort((a, b) => b.ts.localeCompare(a.ts));
  const el = $('#histOut');
  if (!list.length) { el.innerHTML = `<p class="hint">Nessuna lettura salvata per ${esc(veh)}.</p>`; return; }
  // default: confronta le due piu recenti (A = precedente, B = ultima)
  if (!list.find((s) => s.id === cmpB)) cmpB = list[0].id;
  if (!list.find((s) => s.id === cmpA) || cmpA === cmpB) cmpA = list.find((s) => s.id !== cmpB)?.id ?? null;
  const opt = (sel) => list.map((s) => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${fmtDate(s.ts)}${s.simulated ? ' (sim)' : ''}</option>`).join('');
  let html = '<h3>Letture salvate</h3>' + list.map((s) => {
    const codes = [...s.dtcs.stored, ...s.dtcs.pending, ...s.dtcs.permanent];
    return `<div class="item ${codes.length ? 'warn' : 'ok'}"><div class="hrow"><b>${fmtDate(s.ts)}</b>${s.simulated ? '<span class="sim">DATI SIMULATI</span>' : ''}
      <span class="grow">${codes.length ? esc([...new Set(codes)].join(', ')) : 'nessun codice'} · MIL ${s.mil ? 'accesa' : 'spenta'}${s.vin ? ' · ' + esc(s.vin) : ''}</span>
      <button class="small" data-del="${s.id}">Elimina</button></div></div>`;
  }).join('');
  if (list.length >= 2) {
    html += `<h3>Confronto</h3><div class="hrow">Prima: <select id="cmpA">${opt(cmpA)}</select> Dopo: <select id="cmpB">${opt(cmpB)}</select></div><div id="cmpOut"></div>`;
  }
  el.innerHTML = html;
  el.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
    if (confirm('Eliminare questa lettura dallo storico?')) { deleteSnapshot(b.dataset.del); audit('snapshot_deleted', `${$('#vehicle').value} · lettura ${b.dataset.del}`); renderHistory(); }
  }));
  if (list.length >= 2) {
    $('#cmpA').onchange = (e) => { cmpA = e.target.value; renderCompare(list); };
    $('#cmpB').onchange = (e) => { cmpB = e.target.value; renderCompare(list); };
    renderCompare(list);
  }
}

function renderCompare(list) {
  const a = list.find((s) => s.id === cmpA), b = list.find((s) => s.id === cmpB);
  if (!a || !b || a.id === b.id) { $('#cmpOut').innerHTML = '<p class="hint">Scegli due letture diverse.</p>'; return; }
  const [x, y] = a.ts <= b.ts ? [a, b] : [b, a];
  const c = compareSnapshots(x, y);
  const row = (cls, t) => `<div class="item ${cls}">${t}</div>`;
  let h = '';
  h += c.newCodes.length ? row('alert', 'Nuovi codici: ' + c.newCodes.map(esc).join(', ')) : '';
  h += c.goneCodes.length ? row('ok', 'Codici scomparsi: ' + c.goneCodes.map(esc).join(', ')) : '';
  h += c.stillCodes.length ? row('warn', 'Ancora presenti: ' + c.stillCodes.map(esc).join(', ')) : '';
  h += c.milChanged ? row('warn', `Spia MIL: ${c.milChanged.from ? 'accesa' : 'spenta'} → ${c.milChanged.to ? 'accesa' : 'spenta'}`) : '';
  if (!c.newCodes.length && !c.goneCodes.length && !c.stillCodes.length && !c.milChanged) h += row('ok', 'Nessuna differenza nei codici.');
  h += c.values.map((v) => row('info', `${esc(PIDS[v.pid].name)}: ${formatValue(v.pid, v.from)} → <b>${formatValue(v.pid, v.to)}</b> ${esc(PIDS[v.pid].unit)}`)).join('');
  $('#cmpOut').innerHTML = h;
}

// ---- report
function buildReport() {
  if (!S.dtcs) return 'Nessun dato: connetti e leggi prima.';
  const L = [];
  L.push('TORNESE GARAGE — REPORT DIAGNOSTICO (sola lettura)');
  L.push('Data: ' + new Date().toLocaleString());
  L.push('Auto: ' + $('#vehicle').value + (S.vin ? ' · VIN ' + S.vin : ''));
  L.push('Origine dati: ' + $('#kind').selectedOptions[0].text + (S.transport instanceof SimTransport ? ' — DATI SIMULATI, non reali' : ''));
  L.push('');
  const dl = (t, a) => { L.push(t + ':'); if (!a.length) L.push('  nessuno'); a.forEach((c) => L.push(`  ${c} — ${describeDtc(c).text}`)); };
  dl('Codici memorizzati', S.dtcs.stored); dl('Codici in attesa', S.dtcs.pending); dl('Codici permanenti', S.dtcs.permanent);
  L.push('');
  if (S.monitors) {
    L.push(`Spia MIL: ${S.monitors.mil ? 'ACCESA' : 'spenta'}`);
    S.monitors.monitors.forEach((m) => L.push(`  ${m.name}: ${m.complete ? 'completato' : 'NON completato'}`));
    L.push('');
  }
  L.push('Ultimi valori live:');
  for (const p of livePids()) if (S.live[p] != null) L.push(`  ${PIDS[p].name}: ${formatValue(p, S.live[p])} ${PIDS[p].unit}`);
  L.push('');
  L.push('Analisi orientativa:');
  currentAnalysis().forEach((f) => L.push(`  [${f.level}] ${f.text}`));
  L.push('');
  L.push('Nota: indicazioni orientative, non sostituiscono la diagnosi di un meccanico.');
  return L.join('\n');
}
$('#btnCopy').onclick = () => navigator.clipboard.writeText(buildReport());
$('#btnDownload').onclick = () => {
  audit('report_download', $('#vehicle').value);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buildReport()], { type: 'text/plain;charset=utf-8' }));
  a.download = `report-${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
};
