// Scheda tecnica dell'auto: campi, valori iniziali certi e controllo dei collegamenti personali.
// Nessun dato tecnico e' precompilato oltre a quello che Simone ha dichiarato (marca, modello, anno, benzina):
// il resto va copiato dalla carta di circolazione, che e' l'unica fonte affidabile per quella specifica auto.

// src 'v' = campo gia usato altrove (targa, immatricolazione, km) e salvato sul veicolo; altrimenti in v.spec
export const SPEC_GROUPS = [
  { id: 'id', title: 'Identificazione', fields: [
    { k: 'marca', l: 'Marca' }, { k: 'modello', l: 'Modello' }, { k: 'versione', l: 'Versione / allestimento' },
    { k: 'anno', l: 'Anno modello', t: 'number', w: 100 },
    { k: 'plate', l: 'Targa', src: 'v', w: 120, up: true }, { k: 'vin', l: 'Numero di telaio (VIN)', w: 230, up: true, vin: true },
    { k: 'reg', l: 'Prima immatricolazione', t: 'date', src: 'v' }, { k: 'colore', l: 'Colore' },
    { k: 'km', l: 'Km attuali', t: 'number', src: 'v', w: 120 },
    { k: 'acquisto', l: 'Acquistata il', t: 'date' }, { k: 'prezzoAcquisto', l: 'Prezzo di acquisto (euro)', w: 150 },
  ] },
  { id: 'motore', title: 'Motore e trasmissione', fields: [
    { k: 'alimentazione', l: 'Alimentazione', t: 'select', o: ['Benzina', 'Diesel', 'GPL', 'Metano', 'Ibrida', 'Elettrica'] },
    { k: 'cilindrata', l: 'Cilindrata (cc)', t: 'number', w: 120 }, { k: 'cilindri', l: 'Cilindri', t: 'select', o: ['2', '3', '4', '5', '6'] },
    { k: 'kw', l: 'Potenza (kW)', t: 'number', w: 110 }, { k: 'cv', l: 'Potenza (CV)', t: 'number', w: 110 },
    { k: 'codiceMotore', l: 'Codice motore', w: 140 },
    { k: 'cambio', l: 'Cambio', t: 'select', o: ['Manuale', 'Automatico', 'Robotizzato', 'CVT'] },
    { k: 'marce', l: 'Marce', t: 'select', o: ['4', '5', '6', '7', '8'] },
    { k: 'trazione', l: 'Trazione', t: 'select', o: ['Anteriore', 'Posteriore', 'Integrale'] },
    { k: 'euro', l: 'Classe emissioni', t: 'select', o: ['Euro 3', 'Euro 4', 'Euro 5', 'Euro 6', 'Euro 6b', 'Euro 6d-TEMP', 'Euro 6d', 'Euro 6d-ISC-FCM'] },
    { k: 'distribuzione', l: 'Distribuzione', t: 'select', o: ['Cinghia', 'Catena', 'Non so'] },
  ] },
  { id: 'fluidi', title: 'Capacita e fluidi', fields: [
    { k: 'serbatoio', l: 'Serbatoio (litri)', t: 'number', w: 120 },
    { k: 'olioTipo', l: 'Olio motore (specifica)', w: 200 }, { k: 'olioLitri', l: 'Olio (litri)', t: 'number', w: 100 },
    { k: 'refrigerante', l: 'Liquido raffreddamento', w: 200 }, { k: 'freni', l: 'Liquido freni', w: 140 },
    { k: 'ricambi', l: 'Ricambi abituali (filtri, pneumatici, candele...)', t: 'textarea' },
  ] },
  { id: 'gomme', title: 'Pneumatici e ruote', fields: [
    { k: 'gomme', l: 'Misura pneumatici', w: 170 }, { k: 'cerchi', l: 'Cerchi', w: 120 },
    { k: 'barAnt', l: 'Pressione ant. (bar)', t: 'number', w: 130 }, { k: 'barPost', l: 'Pressione post. (bar)', t: 'number', w: 130 },
    { k: 'invernali', l: 'Gomme invernali', t: 'select', o: ['Si', 'No'] },
  ] },
  { id: 'elettrico', title: 'Batteria ed elettrico', fields: [
    { k: 'batteria', l: 'Batteria (tipo / Ah)', w: 200 }, { k: 'batteriaData', l: 'Batteria sostituita il', t: 'date' },
    { k: 'candele', l: 'Candele (tipo)', w: 200 },
  ] },
  { id: 'assicurazione', title: 'Assicurazione e assistenza', fields: [
    { k: 'compagnia', l: 'Compagnia', w: 200 }, { k: 'polizza', l: 'N. polizza', w: 180 }, { k: 'assistenza', l: 'Numero assistenza stradale', w: 200 },
    { k: 'officina', l: 'Officina di fiducia', w: 220 },
  ] },
  { id: 'note', title: 'Note', fields: [{ k: 'note', l: 'Note libere (difetti noti, accessori, modifiche)', t: 'textarea' }] },
];

/** Valori iniziali: solo quelli dichiarati da Simone, ricavati dal nome dell'auto. */
export function defaultSpec(vehicleName) {
  const year = (/\((\d{4})\)/.exec(vehicleName) || [])[1] || '';
  if (/Fiat Tipo/i.test(vehicleName)) return { marca: 'Fiat', modello: 'Tipo', anno: year };
  if (/Volkswagen up/i.test(vehicleName)) return { marca: 'Volkswagen', modello: 'up!', anno: year, versione: '1.0', alimentazione: 'Benzina' };
  return {};
}

/** Completa solo i campi ancora vuoti (non sovrascrive mai quanto inserito). */
export function fillDefaults(spec, vehicleName) {
  const d = defaultSpec(vehicleName);
  for (const [k, val] of Object.entries(d)) if (!spec[k]) spec[k] = val;
  return spec;
}

/** VIN valido: 17 caratteri, lettere e cifre, senza I, O, Q. */
export const isValidVin = (s) => /^[A-HJ-NPR-Z0-9]{17}$/.test(String(s || '').toUpperCase());

/** Collegamenti personali: solo https, senza credenziali, lunghezza limitata. Ritorna l'indirizzo normalizzato o null. */
export function safeHttpsUrl(input) {
  const s = String(input || '').trim();
  if (!s || s.length > 300) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
    if (u.protocol !== 'https:' || u.username || u.password || !u.hostname.includes('.')) return null;
    return u.href;
  } catch (_) {
    return null;
  }
}
