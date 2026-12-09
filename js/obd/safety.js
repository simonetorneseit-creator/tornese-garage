// SICUREZZA: l'app e' SOLO LETTURA.
// Ogni comando verso l'adattatore passa da assertReadOnly(): se non e' in lista, viene rifiutato
// PRIMA di essere inviato. Non esiste nessun percorso di codice che scriva, cancelli o codifichi.
//
// Servizi OBD-II ammessi (solo lettura):
//   01 dati live | 02 freeze frame | 03 codici memorizzati | 07 codici in attesa
//   09 info veicolo (VIN) | 0A codici permanenti
// VIETATI (non presenti): 04 cancella codici, 08 controllo componenti, 10/11/14/22-2F/2E/31/34-3E (UDS scrittura/routine).

export const ALLOWED_SERVICES = new Set(['01', '02', '03', '07', '09', '0A']);

// Comandi AT di configurazione dell'adattatore ELM327 (non toccano l'auto).
const ALLOWED_AT = /^AT(Z|E[01]|L[01]|S[01]|H[01]|CAF[01]|SP[0-9A]|DP|DPN|RV|I|AT[012]|ST[0-9A-F]{1,2})$/;

export class ForbiddenCommandError extends Error {}

export function assertReadOnly(cmd) {
  const c = String(cmd).replace(/\s+/g, '').toUpperCase();
  if (c.startsWith('AT')) {
    if (!ALLOWED_AT.test(c)) throw new ForbiddenCommandError(`Comando AT non ammesso: ${c}`);
    return c;
  }
  if (!/^[0-9A-F]+$/.test(c) || c.length < 2 || c.length > 14 || c.length % 2 !== 0) {
    throw new ForbiddenCommandError(`Comando non valido: ${c}`);
  }
  const service = c.slice(0, 2);
  if (!ALLOWED_SERVICES.has(service)) {
    throw new ForbiddenCommandError(`Servizio OBD ${service} bloccato: l'app e' in sola lettura`);
  }
  return c;
}
