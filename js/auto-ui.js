// Scheda "Auto": caratteristiche tecniche, collegamenti per marca e collegamenti personali.
import { SPEC_GROUPS, fillDefaults, isValidVin, safeHttpsUrl } from './specs.js';
import { loadDocs, saveDocs, vehicleDocs } from './docs.js';
import { BRAND_LINKS, brandOf } from './links.js';
import { audit } from './audit.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initAutoUI(getVehicle) {
  const out = $('#autoOut');
  let linkMsg = '';

  const get = (v, f) => (f.src === 'v' ? v[f.k] : v.spec[f.k]) ?? '';

  function fieldHtml(v, f) {
    const val = get(v, f);
    const w = f.w ? ` style="width:${f.w}px"` : '';
    const common = `data-k="${f.k}" data-src="${f.src || 's'}" ${f.up ? 'data-up="1"' : ''}`;
    let inner;
    if (f.t === 'select') {
      inner = `<select ${common}><option value="">—</option>${f.o.map((o) => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    } else if (f.t === 'textarea') {
      inner = `<textarea ${common} rows="3" style="width:100%">${esc(val)}</textarea>`;
    } else {
      inner = `<input ${common} type="${f.t || 'text'}" value="${esc(val)}"${w}${f.vin ? ' maxlength="17"' : ''}>`;
    }
    const warn = f.vin && val && !isValidVin(val) ? ' <span class="chip warn">17 caratteri, senza I, O, Q</span>' : '';
    return `<label>${esc(f.l)}${inner}${warn}</label>`;
  }

  function render() {
    const db = loadDocs();
    const name = getVehicle();
    const v = vehicleDocs(db, name);
    fillDefaults(v.spec, name);
    const all = SPEC_GROUPS.flatMap((g) => g.fields).filter((f) => f.t !== 'textarea');
    const filled = all.filter((f) => String(get(v, f)).trim() !== '').length;
    const pct = Math.round((filled / all.length) * 100);
    const title = [v.spec.marca, v.spec.modello, v.spec.versione].filter(Boolean).join(' ') || name;
    const brand = brandOf(name);

    let h = `<div class="item ok"><div class="hrow"><b class="grow" style="font-size:18px">${esc(title)}${v.spec.anno ? ' · ' + esc(v.spec.anno) : ''}</b>
      <span class="chip ${pct >= 70 ? 'ok' : 'info'}">scheda compilata al ${pct}%</span></div></div>
      <p class="hint">Copia i dati dalla <b>carta di circolazione</b>: e l'unica fonte affidabile per questa auto. Restano solo su questo dispositivo (e nel backup).</p>`;
    for (const g of SPEC_GROUPS) {
      h += `<h3>${esc(g.title)}</h3><div class="hrow" style="align-items:end">${g.fields.map((f) => fieldHtml(v, f)).join('')}</div>`;
    }

    h += '<h3>Collegamenti per questa auto</h3><div class="links">' +
      (brand ? BRAND_LINKS[brand].map((l) => linkCard(l)).join('') : '<p class="hint">Nessun collegamento specifico per questa marca.</p>') + '</div>';

    h += '<h3>I miei collegamenti</h3>';
    h += v.myLinks.length
      ? '<div class="links">' + v.myLinks.map((l) => `<div class="link"><a href="${esc(l.u)}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:none"><b>${esc(l.t)} ↗</b><span>${esc(new URL(l.u).hostname)}</span></a>
        <button class="small" data-rmlink="${esc(l.id)}" style="align-self:flex-start">Rimuovi</button></div>`).join('') + '</div>'
      : '<p class="hint">Nessun collegamento personale: aggiungi quelli che usi (officina, assicurazione, area clienti…).</p>';
    h += `<div class="hrow" style="margin-top:8px"><input id="lkName" placeholder="Nome (es. Area clienti assicurazione)" maxlength="60"><input id="lkUrl" class="grow" placeholder="https://…" maxlength="300"><button id="lkAdd">Aggiungi</button></div>
      <p class="status ${linkMsg ? 'err' : ''}" id="lkMsg">${esc(linkMsg)}</p>
      <p class="hint">Si accettano solo indirizzi sicuri (https). Non inserire password nell'indirizzo.</p>`;
    out.innerHTML = h;
  }

  function linkCard(l) {
    return `<a class="link" href="${esc(l.u)}" target="_blank" rel="noopener noreferrer"><b>${esc(l.t)} ↗</b><span>${esc(l.d)}</span></a>`;
  }

  out.addEventListener('change', (e) => {
    const t = e.target;
    const k = t.dataset.k;
    if (!k) return;
    const name = getVehicle();
    const db = loadDocs();
    const v = vehicleDocs(db, name);
    fillDefaults(v.spec, name);
    let nv = t.value.trim();
    if (t.dataset.up === '1') nv = nv.toUpperCase();
    const top = t.dataset.src === 'v';
    const old = (top ? v[k] : v.spec[k]) ?? '';
    if (old === nv) return;
    audit('auto_spec', `${name} · ${k}: ${old || '—'} → ${nv || '—'}`);
    if (top) v[k] = nv; else v.spec[k] = nv;
    saveDocs(db);
    render();
  });

  out.addEventListener('click', (e) => {
    const name = getVehicle();
    if (e.target.id === 'lkAdd') {
      const t = $('#lkName').value.trim();
      const u = safeHttpsUrl($('#lkUrl').value);
      if (!t || !u) { linkMsg = !t ? 'Scrivi un nome.' : 'Indirizzo non valido: deve essere https://…'; render(); return; }
      const db = loadDocs();
      const v = vehicleDocs(db, name);
      if (v.myLinks.length >= 50) { linkMsg = 'Massimo 50 collegamenti.'; render(); return; }
      v.myLinks.push({ id: 'l' + Date.now().toString(36), t: t.slice(0, 60), u });
      saveDocs(db);
      audit('auto_link_added', `${name} · ${t} · ${new URL(u).hostname}`);
      linkMsg = '';
      render();
    } else if (e.target.dataset.rmlink) {
      const db = loadDocs();
      const v = vehicleDocs(db, name);
      const l = v.myLinks.find((x) => x.id === e.target.dataset.rmlink);
      if (l && confirm('Rimuovere questo collegamento?')) {
        v.myLinks = v.myLinks.filter((x) => x.id !== l.id);
        saveDocs(db);
        audit('auto_link_removed', `${name} · ${l.t}`);
        render();
      }
    }
  });

  return render;
}
