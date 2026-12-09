// Decodifica dei codici guasto (DTC) e descrizioni in italiano.
// ATTENZIONE: il database copre solo i codici generici piu comuni (SAE J2012). I codici
// specifici del costruttore (P1xxx, P3xxx, U/B/C specifici) non hanno descrizione qui.

const L = ['P', 'C', 'B', 'U'];

/** Una coppia di byte -> "P0301". */
export function decodeDtc(b0, b1) {
  return (
    L[(b0 >> 6) & 3] +
    ((b0 >> 4) & 3) +
    (b0 & 0xf).toString(16).toUpperCase() +
    ((b1 >> 4) & 0xf).toString(16).toUpperCase() +
    (b1 & 0xf).toString(16).toUpperCase()
  );
}

/** Estrae i DTC da una risposta dei servizi 03/07/0A (primo byte 43/47/4A). Gestisce il padding 0000 e il byte di conteggio. */
export function dtcsFromMessage(bytes) {
  let data = bytes.slice(1);
  if (data.length % 2 === 1) data = data.slice(1); // byte di conteggio (alcune centraline)
  const out = [];
  for (let i = 0; i + 1 < data.length; i += 2) {
    if (data[i] === 0 && data[i + 1] === 0) continue;
    out.push(decodeDtc(data[i], data[i + 1]));
  }
  return out;
}

export const DTC_DB = {
  P0016: 'Correlazione albero motore / albero a camme (banco 1 sensore A)',
  P0030: 'Circuito riscaldatore sonda lambda a monte (banco 1)',
  P0087: 'Pressione rail carburante troppo bassa',
  P0100: 'Circuito flussometro aria (MAF)',
  P0101: 'Flussometro aria (MAF) fuori campo / prestazioni',
  P0102: 'Flussometro aria (MAF) segnale basso',
  P0103: 'Flussometro aria (MAF) segnale alto',
  P0105: 'Circuito sensore pressione collettore (MAP)',
  P0106: 'Sensore MAP fuori campo / prestazioni',
  P0107: 'Sensore MAP segnale basso',
  P0108: 'Sensore MAP segnale alto',
  P0110: 'Circuito sensore temperatura aria aspirata',
  P0112: 'Sensore temperatura aria aspirata segnale basso',
  P0113: 'Sensore temperatura aria aspirata segnale alto',
  P0115: 'Circuito sensore temperatura liquido raffreddamento',
  P0116: 'Sensore temperatura liquido fuori campo',
  P0117: 'Sensore temperatura liquido segnale basso',
  P0118: 'Sensore temperatura liquido segnale alto',
  P0119: 'Sensore temperatura liquido segnale intermittente',
  P0120: 'Circuito sensore posizione farfalla / pedale A',
  P0121: 'Sensore posizione farfalla fuori campo / prestazioni',
  P0122: 'Sensore posizione farfalla segnale basso',
  P0123: 'Sensore posizione farfalla segnale alto',
  P0125: 'Temperatura liquido insufficiente per controllo a ciclo chiuso',
  P0128: 'Termostato: temperatura liquido sotto il valore di regolazione',
  P0130: 'Circuito sonda lambda a monte (banco 1)',
  P0131: 'Sonda lambda a monte (banco 1) tensione bassa',
  P0132: 'Sonda lambda a monte (banco 1) tensione alta',
  P0133: 'Sonda lambda a monte (banco 1) risposta lenta',
  P0134: 'Sonda lambda a monte (banco 1) nessuna attivita',
  P0135: 'Riscaldatore sonda lambda a monte (banco 1)',
  P0136: 'Circuito sonda lambda a valle (banco 1)',
  P0137: 'Sonda lambda a valle (banco 1) tensione bassa',
  P0138: 'Sonda lambda a valle (banco 1) tensione alta',
  P0141: 'Riscaldatore sonda lambda a valle (banco 1)',
  P0171: 'Miscela troppo povera (banco 1)',
  P0172: 'Miscela troppo ricca (banco 1)',
  P0174: 'Miscela troppo povera (banco 2)',
  P0175: 'Miscela troppo ricca (banco 2)',
  P0201: 'Circuito iniettore cilindro 1',
  P0202: 'Circuito iniettore cilindro 2',
  P0203: 'Circuito iniettore cilindro 3',
  P0204: 'Circuito iniettore cilindro 4',
  P0217: 'Surriscaldamento motore',
  P0230: 'Circuito pompa carburante (primario)',
  P0234: 'Sovralimentazione eccessiva (turbo)',
  P0299: 'Sovralimentazione insufficiente (turbo)',
  P0300: 'Mancate combustioni casuali / su piu cilindri',
  P0301: 'Mancata combustione cilindro 1',
  P0302: 'Mancata combustione cilindro 2',
  P0303: 'Mancata combustione cilindro 3',
  P0304: 'Mancata combustione cilindro 4',
  P0325: 'Circuito sensore di detonazione 1',
  P0335: 'Circuito sensore posizione albero motore',
  P0336: 'Sensore albero motore fuori campo / prestazioni',
  P0340: 'Circuito sensore posizione albero a camme',
  P0341: 'Sensore albero a camme fuori campo / prestazioni',
  P0351: 'Circuito primario/secondario bobina accensione A',
  P0352: 'Circuito primario/secondario bobina accensione B',
  P0353: 'Circuito primario/secondario bobina accensione C',
  P0354: 'Circuito primario/secondario bobina accensione D',
  P0400: 'Ricircolo gas di scarico (EGR) flusso anomalo',
  P0401: 'EGR flusso insufficiente',
  P0402: 'EGR flusso eccessivo',
  P0420: 'Efficienza catalizzatore sotto soglia (banco 1)',
  P0430: 'Efficienza catalizzatore sotto soglia (banco 2)',
  P0440: 'Sistema controllo vapori carburante (EVAP)',
  P0441: 'EVAP flusso di spurgo anomalo',
  P0442: 'EVAP piccola perdita rilevata',
  P0443: 'Circuito valvola di spurgo EVAP',
  P0446: 'Circuito valvola sfiato EVAP',
  P0455: 'EVAP grossa perdita rilevata (controlla il tappo del serbatoio)',
  P0456: 'EVAP perdita molto piccola rilevata',
  P0480: 'Circuito ventola raffreddamento 1',
  P0500: 'Sensore velocita veicolo',
  P0505: 'Sistema controllo minimo (idle)',
  P0506: 'Regime minimo piu basso del previsto',
  P0507: 'Regime minimo piu alto del previsto',
  P0560: 'Tensione di sistema',
  P0562: 'Tensione di sistema bassa (batteria / alternatore)',
  P0563: 'Tensione di sistema alta',
  P0571: 'Circuito interruttore freno',
  P0601: 'Errore memoria interna centralina motore',
  P0605: 'Errore ROM centralina motore',
  P0606: 'Errore processore centralina motore',
  P0700: 'Sistema controllo cambio (richiede lettura cambio)',
  U0100: 'Comunicazione persa con la centralina motore',
  U0121: 'Comunicazione persa con la centralina ABS',
  U0140: 'Comunicazione persa con il body computer',
};

const RANGES = [
  ['P00', 'Sistema aria / carburante (generico)'],
  ['P01', 'Sistema aria / carburante (generico)'],
  ['P02', 'Sistema alimentazione / iniettori (generico)'],
  ['P03', 'Accensione / mancate combustioni (generico)'],
  ['P04', 'Controllo emissioni (generico)'],
  ['P05', 'Velocita / minimo / ausiliari (generico)'],
  ['P06', 'Centralina e circuiti di uscita (generico)'],
  ['P07', 'Cambio / trasmissione (generico)'],
  ['P08', 'Cambio / trasmissione (generico)'],
  ['P09', 'Cambio / trasmissione (generico)'],
];

export function describeDtc(code) {
  if (DTC_DB[code]) return { text: DTC_DB[code], known: true };
  if (code[0] === 'U') return { text: 'Errore di comunicazione tra centraline (rete CAN)', known: false };
  if (code[0] === 'B') return { text: 'Codice carrozzeria (airbag, clima, comfort)', known: false };
  if (code[0] === 'C') return { text: 'Codice telaio (ABS, ESP, sterzo, sospensioni)', known: false };
  if (code[1] === '1' || code[1] === '3') return { text: 'Codice specifico del costruttore: serve un manuale o un database dedicato', known: false };
  const r = RANGES.find(([p]) => code.startsWith(p));
  return { text: `${r ? r[1] : 'Codice generico motore'} — descrizione precisa non presente nel database dell'app`, known: false };
}
