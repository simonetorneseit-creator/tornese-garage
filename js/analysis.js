// Interpretazione dei dati: trasforma codici e valori live in indicazioni in italiano.
// SONO INDICAZIONI ORIENTATIVE, non una diagnosi: servono a capire cosa chiedere al meccanico.

const RULES = [
  [/^P030[1-9]$/, 'alert', (c) => `Mancate combustioni sul cilindro ${c[4]}: tipicamente candela, bobina, iniettore o compressione. Evita carichi elevati: il catalizzatore si puo' danneggiare.`],
  [/^P0300$/, 'alert', () => 'Mancate combustioni su piu cilindri: guarda candele, bobine, aria/carburante. Evita carichi elevati.'],
  [/^P017[14]$/, 'warn', () => 'Miscela povera: cause tipiche sono prese d\'aria nel collettore, flussometro sporco, pressione carburante bassa.'],
  [/^P017[25]$/, 'warn', () => 'Miscela ricca: cause tipiche sono iniettori che perdono, sonda lambda, filtro aria intasato.'],
  [/^P04[23]0$/, 'warn', () => 'Efficienza del catalizzatore bassa: spesso catalizzatore esaurito o sonda a valle; verifica prima assenza di mancate combustioni.'],
  [/^P04(4[0-9]|5[0-9])$/, 'info', () => 'Sistema vapori carburante (EVAP): controlla prima il tappo del serbatoio, spesso e\' solo quello.'],
  [/^P013[0-9]$|^P014[0-9]$/, 'warn', () => 'Problema alle sonde lambda o ai loro riscaldatori.'],
  [/^P010[0-9]$/, 'warn', () => 'Problema al flussometro (MAF) o al sensore di pressione collettore (MAP).'],
  [/^P011[0-9]$/, 'warn', () => 'Problema ai sensori di temperatura aria o liquido di raffreddamento.'],
  [/^P033[0-9]$|^P034[0-9]$/, 'alert', () => 'Sensore albero motore / albero a camme: puo\' causare mancato avviamento o spegnimenti.'],
  [/^P0217$/, 'alert', () => 'Surriscaldamento motore: fermati appena possibile e controlla livello liquido e ventola.'],
  [/^P056[0-3]$/, 'warn', () => 'Tensione di sistema anomala: controlla batteria, morsetti e alternatore.'],
  [/^P06/, 'warn', () => 'Problema interno alla centralina motore: va letto con strumenti dedicati dal meccanico.'],
  [/^U/, 'warn', () => 'Errore di comunicazione sulla rete CAN: controlla batteria e connettori; spesso e\' una conseguenza di tensione bassa.'],
];

export function analyze({ dtcs, live, monitors, freeze }) {
  const out = [];
  const add = (level, text) => out.push({ level, text });
  const all = new Set([...(dtcs?.stored || []), ...(dtcs?.pending || []), ...(dtcs?.permanent || [])]);

  if (dtcs) {
    if (!all.size) add('ok', 'Nessun codice errore memorizzato, in attesa o permanente.');
    for (const code of all) {
      const r = RULES.find(([re]) => re.test(code));
      if (r) add(r[1], `${code}: ${r[2](code)}`);
      else add('info', `${code}: codice non classificato dall'app, cerca il significato esatto per il tuo modello.`);
    }
    if (dtcs.pending.length && !dtcs.stored.length) add('info', 'Ci sono solo codici in attesa: il guasto e\' stato visto una volta e non ancora confermato.');
  }
  if (monitors) {
    if (monitors.mil) add('warn', 'La spia motore (MIL) risulta ACCESA.');
    const inc = monitors.monitors.filter((m) => !m.complete).map((m) => m.name);
    if (inc.length) add('info', `Test di prontezza emissioni non completati: ${inc.join(', ')}. Per la revisione serve completarli (dopo una cancellazione codici o un guasto).`);
  }

  const rpm = live?.[0x0c];
  const running = rpm != null && rpm > 300;
  const v = live?.[0x42];
  if (v != null) {
    if (running && v < 13.2) add('warn', `Tensione ${v.toFixed(1)} V a motore acceso: l'alternatore potrebbe non caricare bene (atteso ~13.5-14.8 V).`);
    else if (running && v > 15) add('warn', `Tensione ${v.toFixed(1)} V alta: possibile regolatore dell'alternatore difettoso.`);
    else if (!running && v < 11.8) add('warn', `Tensione ${v.toFixed(1)} V a motore spento: batteria scarica o debole.`);
  }
  const ect = live?.[0x05];
  if (ect != null && ect > 108) add('alert', `Temperatura liquido ${Math.round(ect)} °C: troppo alta.`);
  const ltft = live?.[0x07];
  if (ltft != null && Math.abs(ltft) > 10) add('warn', `Correzione carburante a lungo termine ${ltft.toFixed(1)} %: ${ltft > 0 ? 'il motore compensa una miscela povera (prese d\'aria, MAF, pressione carburante)' : 'il motore compensa una miscela ricca'}.`);
  const stft = live?.[0x06];
  if (stft != null && Math.abs(stft) > 15) add('info', `Correzione carburante a breve termine ${stft.toFixed(1)} %: valore elevato, da tenere d'occhio.`);

  if (freeze?.dtc) add('info', `Dati congelati disponibili: registrati quando e' comparso ${freeze.dtc} (utili per capire in quali condizioni si e' verificato).`);
  return out;
}
