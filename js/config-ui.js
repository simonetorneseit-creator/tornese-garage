// Pagina di configurazione del pilota e registro delle attivita.
import { loadProfiles, saveProfiles, setPin, removePin, checkPin, validPin } from './profiles.js';
import { audit, loadAudit, verifyChain, currentUser } from './audit.js';
import { verifyIntegrity } from './integrity.js';
import { APP_VERSION } from './version.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
}

export function initConfigUI({ goTo, setVehicle }) {
  const out = $('#configOut');
  const aout = $('#auditOut');
  let integrity = null;
  let flash = '';

  async function refreshIntegrity() {
    integrity = await verifyIntegrity();
    if (integrity.state === 'mismatch') await audit('integrity_warning', 'file diversi dal previsto: ' + integrity.changed.join(', '));
    renderConfig();
  }

  function integrityHtml() {
    if (!integrity) return '<span class="chip info">controllo in corso…</span>';
    if (integrity.state === 'ok') return `<span class="chip ok">file integri (${integrity.n} controllati, v${esc(integrity.version)})</span>`;
    if (integrity.state === 'missing') return '<span class="chip warn">non verificabile (manca integrity.json)</span>';
    return `<span class="chip alert">ATTENZIONE: file diversi dal previsto</span><div class="item alert">${integrity.changed.map(esc).join('<br>')}<br>Se non hai appena aggiornato l'app, non inserire dati sensibili e avvisa l'altro pilota.</div>`;
  }

  function renderConfig() {
    const user = currentUser();
    const profiles = loadProfiles();
    const p = profiles[user];
    if (!p) { out.innerHTML = '<p class="hint">Scegli un pilota per aprire la configurazione.</p>'; return; }
    const vehicles = [...$('#vehicle').options].map((o) => o.value || o.text);
    const opt = vehicles.map((v) => `<option ${p.vehicle === v ? 'selected' : ''}>${esc(v)}</option>`).join('');
    out.innerHTML = `
      <h3>Pilota</h3>
      <div class="item ok"><b>${esc(user)}</b> · app v${esc(APP_VERSION)}</div>
      <div class="hrow">
        <label>Auto predefinita<select id="cfgVehicle"><option value="">(nessuna)</option>${opt}</select></label>
        <label class="chk"><input type="checkbox" id="cfgOpen" ${p.openApp ? 'checked' : ''}> Apri direttamente l'app (salta questa pagina all'avvio)</label>
      </div>

      <h3>PIN di accesso</h3>
      <div class="hrow">Stato: ${p.pin ? '<span class="chip ok">impostato</span>' : '<span class="chip warn">non impostato: chiunque puo\' entrare come ' + esc(user) + '</span>'}</div>
      <div class="hrow" style="margin-top:8px">
        ${p.pin ? '<label>PIN attuale<input type="password" id="pinCur" inputmode="numeric" maxlength="10" autocomplete="off" style="width:110px"></label>' : ''}
        <label>Nuovo PIN (6-10 cifre)<input type="password" id="pinNew" inputmode="numeric" maxlength="10" autocomplete="off" style="width:130px"></label>
        <label>Ripeti<input type="password" id="pinNew2" inputmode="numeric" maxlength="10" autocomplete="off" style="width:110px"></label>
        <button id="pinSet" class="primary">${p.pin ? 'Cambia PIN' : 'Imposta PIN'}</button>
        ${p.pin ? '<button id="pinDel">Rimuovi PIN</button>' : ''}
      </div>
      <p class="status ${flash.startsWith('!') ? 'err' : 'ok'}" id="cfgMsg">${esc(flash.replace(/^!/, ''))}</p>

      <h3>Sicurezza</h3>
      <div class="hrow">Integrità dei file: ${integrityHtml()} <button class="small" id="cfgRecheck">Ricontrolla</button></div>
      <div class="hrow" style="margin-top:6px">Protezione contro script esterni (CSP): <span class="chip ${document.querySelector('meta[http-equiv="Content-Security-Policy"]') ? 'ok' : 'alert'}">${document.querySelector('meta[http-equiv="Content-Security-Policy"]') ? 'attiva' : 'assente'}</span></div>
      <p class="hint">Cosa protegge e cosa no: il PIN e il registro impediscono l'uso casuale e rendono visibili le modifiche, ma i dati stanno nel browser di questo PC e non sono cifrati.
      L'app non contatta nessun server esterno e non esegue codice di terzi. Per impedire che qualcuno modifichi l'app stessa, l'account che la pubblica deve avere la verifica in due passaggi e nessun altro accesso in scrittura.</p>

      <div class="hrow" style="margin-top:14px"><button id="cfgGo" class="primary">Vai all'app →</button></div>`;
  }

  out.addEventListener('change', async (e) => {
    const user = currentUser();
    const all = loadProfiles();
    if (!all[user]) return;
    if (e.target.id === 'cfgVehicle') {
      all[user].vehicle = e.target.value;
      saveProfiles(all);
      await audit('config', `auto predefinita: ${e.target.value || '(nessuna)'}`);
      if (e.target.value) setVehicle(e.target.value);
    } else if (e.target.id === 'cfgOpen') {
      all[user].openApp = e.target.checked;
      saveProfiles(all);
      await audit('config', `apri direttamente l'app: ${e.target.checked ? 'si' : 'no'}`);
    }
  });

  out.addEventListener('click', async (e) => {
    const user = currentUser();
    const p = loadProfiles()[user];
    if (!p) return;
    const id = e.target.id;
    if (id === 'cfgGo') goTo('live');
    else if (id === 'cfgRecheck') { integrity = null; renderConfig(); refreshIntegrity(); }
    else if (id === 'pinSet') {
      const cur = $('#pinCur')?.value ?? '';
      const n1 = $('#pinNew').value;
      const n2 = $('#pinNew2').value;
      if (!validPin(n1)) flash = '!Il PIN deve avere da 6 a 10 cifre.';
      else if (n1 !== n2) flash = '!I due PIN non coincidono.';
      else if (p.pin && !(await checkPin(user, cur)).ok) { flash = '!PIN attuale errato (o profilo bloccato).'; await audit('pin_change_failed', 'PIN attuale errato'); }
      else {
        await setPin(user, n1);
        await audit(p.pin ? 'pin_changed' : 'pin_set', '');
        flash = 'PIN salvato.';
      }
      renderConfig();
    } else if (id === 'pinDel') {
      if (!(await checkPin(user, $('#pinCur').value)).ok) { flash = '!PIN attuale errato (o profilo bloccato).'; await audit('pin_remove_failed', 'PIN attuale errato'); }
      else if (confirm('Rimuovere il PIN? Chiunque potra\' entrare come ' + user + '.')) { removePin(user); await audit('pin_removed', ''); flash = 'PIN rimosso.'; }
      renderConfig();
    }
  });

  // ---- registro attivita
  let filterUser = '';
  let filterText = '';
  let verifyMsg = '';

  function renderAudit() {
    const list = loadAudit();
    const rows = list.filter((e) => (!filterUser || e.user === filterUser) && (!filterText || (e.action + ' ' + e.detail).toLowerCase().includes(filterText.toLowerCase()))).reverse().slice(0, 300);
    aout.innerHTML = `
      <div class="hrow">
        <label>Pilota<select id="aUser"><option value="">Tutti</option><option ${filterUser === 'Giovanni' ? 'selected' : ''}>Giovanni</option><option ${filterUser === 'Simone' ? 'selected' : ''}>Simone</option></select></label>
        <label>Cerca<input id="aText" value="${esc(filterText)}" placeholder="azione o dettaglio"></label>
        <button id="aVerify">Verifica integrità del registro</button>
        <button id="aJson">Esporta .json</button><button id="aCsv">Esporta .csv</button>
        <span class="grow" id="aMsg">${verifyMsg}</span>
      </div>
      <p class="hint">${list.length} voci totali (ultime ${rows.length} mostrate). Ogni voce è collegata alla precedente: una modifica o cancellazione nel mezzo viene rilevata dalla verifica.</p>
      <div class="tablewrap"><table class="audit"><thead><tr><th>#</th><th>Quando</th><th>Chi</th><th>Azione</th><th>Dettaglio</th></tr></thead><tbody>
      ${rows.map((e) => `<tr><td>${e.seq}</td><td>${esc(new Date(e.ts).toLocaleString('it-IT'))}</td><td>${esc(e.user)}</td><td><code>${esc(e.action)}</code></td><td>${esc(e.detail)}</td></tr>`).join('') || '<tr><td colspan="5" class="hint">Nessuna voce.</td></tr>'}
      </tbody></table></div>`;
  }

  aout.addEventListener('change', (e) => {
    if (e.target.id === 'aUser') filterUser = e.target.value;
    else if (e.target.id === 'aText') filterText = e.target.value;
    else return;
    renderAudit();
  });
  aout.addEventListener('click', async (e) => {
    const id = e.target.id;
    if (id === 'aVerify') {
      const r = await verifyChain();
      verifyMsg = r.ok ? `<span class="chip ok">catena integra (${r.count} voci)</span>` : `<span class="chip alert">MANOMISSIONE: la voce n. ${r.brokenAt} non torna</span>`;
      if (!r.ok) await audit('audit_tamper_detected', `voce ${r.brokenAt}`);
      renderAudit();
    } else if (id === 'aJson') {
      download(`tornese-garage-registro-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(loadAudit(), null, 1), 'application/json');
      await audit('audit_export', 'json');
    } else if (id === 'aCsv') {
      const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
      const csv = ['seq,ts,user,action,detail', ...loadAudit().map((x) => [x.seq, x.ts, q(x.user), q(x.action), q(x.detail)].join(','))].join('\n');
      download(`tornese-garage-registro-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
      await audit('audit_export', 'csv');
    }
  });

  refreshIntegrity();
  return { renderConfig, renderAudit };
}
