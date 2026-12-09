// Schermata iniziale: scelta del pilota (Giovanni / Simone) ed eventuale PIN.
// NB: e' un blocco d'uso, non crittografia dei dati: chi ha accesso al PC puo' comunque aprire gli strumenti del browser.
import { PROFILES, loadProfiles, checkPin } from './profiles.js';
import { audit, USER_KEY } from './audit.js';

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export function initGate(onLogin) {
  const gate = document.querySelector('#gate');

  function card(title, sub) {
    gate.replaceChildren();
    const c = el('div', 'gate-card');
    c.append(el('img', 'gate-logo'), el('h2', '', title), el('p', 'hint', sub));
    c.firstChild.src = 'assets/logo.svg';
    c.firstChild.alt = '';
    gate.append(c);
    return c;
  }

  function chooser() {
    const c = card('Tornese Garage', 'Chi sta guidando?');
    const row = el('div', 'gate-row');
    const profiles = loadProfiles();
    for (const name of PROFILES) {
      const b = el('button', 'gate-pilot');
      b.append(el('span', 'gate-avatar', name[0]), el('span', '', name), el('small', '', profiles[name].pin ? 'PIN richiesto' : 'nessun PIN'));
      b.onclick = () => (profiles[name].pin ? pinStep(name) : enter(name));
      row.append(b);
    }
    c.append(row);
  }

  function pinStep(name) {
    const c = card(`Ciao ${name}`, 'Inserisci il tuo PIN');
    const input = el('input');
    input.type = 'password';
    input.inputMode = 'numeric';
    input.maxLength = 10;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'PIN');
    const msg = el('p', 'status err');
    const go = el('button', 'primary', 'Entra');
    const back = el('button', '', 'Indietro');
    const submit = async () => {
      go.disabled = true;
      const r = await checkPin(name, input.value);
      go.disabled = false;
      input.value = '';
      if (r.ok) return enter(name);
      await audit('login_failed', r.lockedSeconds ? `profilo bloccato per ${r.lockedSeconds}s` : `PIN errato, tentativi rimasti ${r.remaining}`, name);
      msg.textContent = r.lockedSeconds ? `Troppi tentativi: riprova tra ${r.lockedSeconds} secondi.` : `PIN errato. Tentativi rimasti prima del blocco: ${r.remaining}.`;
      input.focus();
    };
    go.onclick = submit;
    input.onkeydown = (e) => e.key === 'Enter' && submit();
    back.onclick = chooser;
    c.append(input, msg, el('div', 'gate-row'));
    c.lastChild.append(back, go);
    input.focus();
  }

  async function enter(name) {
    sessionStorage.setItem(USER_KEY, name);
    await audit('login', '', name);
    gate.hidden = true;
    onLogin(name, true);
  }

  return {
    show() {
      sessionStorage.removeItem(USER_KEY);
      gate.hidden = false;
      chooser();
    },
  };
}
