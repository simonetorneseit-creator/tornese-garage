// Avvisi di sicurezza mostrati all'accesso: cosa e' successo da quando questo pilota era entrato l'ultima volta.
// Si basano sul registro delle attivita (audit.js).
const GLOBAL = {
  backup_import: 'e stato importato un backup (ha sostituito storico, scadenze e pagamenti)',
  integrity_warning: "i file dell'app non coincidevano con quelli previsti",
  audit_tamper_detected: 'il registro delle attivita risultava manomesso',
};

/** @returns {{level:string,text:string}[]} avvisi dal login precedente di `user` a oggi. Nessuno al primo accesso. */
export function securityNotices(list, user) {
  const logins = [];
  list.forEach((e, i) => { if (e.user === user && e.action === 'login') logins.push(i); });
  if (logins.length < 2) return [];
  const since = logins[logins.length - 2];
  const recent = list.slice(since + 1);
  const out = [];
  const failed = recent.filter((e) => e.action === 'login_failed' && e.user === user);
  if (failed.length) out.push({ level: 'alert', text: `${failed.length} tentativ${failed.length === 1 ? 'o' : 'i'} di accesso falliti al tuo profilo dall'ultima volta (ultimo: ${new Date(failed[failed.length - 1].ts).toLocaleString('it-IT')}).` });
  for (const [action, what] of Object.entries(GLOBAL)) {
    const hits = recent.filter((e) => e.action === action && (action !== 'backup_import' || e.user !== user));
    if (hits.length) out.push({ level: action === 'backup_import' ? 'warn' : 'alert', text: `Dall'ultima volta: ${what}${hits[0].user && hits[0].user !== '(nessuno)' ? ` (${hits[0].user})` : ''}.` });
  }
  return out;
}
