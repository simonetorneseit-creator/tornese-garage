// Collegamenti a servizi ufficiali. Indirizzi controllati il 09/12/2026 con una ricerca web.
// I link aprono solo la pagina del servizio: nessun dato (targa, VIN) viene inserito nell'indirizzo.
// Se un indirizzo smette di funzionare, i siti cambiano struttura: cerca il servizio dalla home.

export const LINKS = [
  { t: "Portale dell'Automobilista", u: 'https://www.ilportaledellautomobilista.it/',
    d: 'Sito del Ministero dei Trasporti: verifica ultima revisione e copertura RCA con la targa (servizi online), dati veicolo e patente.' },
  { t: 'Revisione periodica (MIT)', u: 'https://mit.gov.it/index.php/revisione-periodica-veicoli',
    d: 'Regole ufficiali sulla revisione: cadenze, dove farla, cosa si rischia se scade.' },
  { t: 'Bollo auto (ACI)', u: 'https://aci.gov.it/servizi/bollo-auto/',
    d: 'Calcolo, verifica e pagamento del bollo tramite pagoPA. Alcune regioni hanno portali propri.' },
  { t: 'Servizi online ACI', u: 'https://aci.gov.it/servizi/tutti-i-servizi-online/',
    d: "Elenco di tutti i servizi online dell'Automobile Club d'Italia." },
  { t: 'App IO', u: 'https://io.italia.it/',
    d: 'App dei servizi pubblici: permette di verificare e pagare il bollo auto (accesso con SPID o CIE).' },
  { t: 'CONSAP', u: 'https://www.consap.it/',
    d: "Alternativa per controllare la copertura assicurativa RCA di un veicolo." },
  { t: 'IVASS', u: 'https://www.ivass.it/',
    d: "Vigilanza sulle assicurazioni: controlla che la compagnia sia autorizzata, per evitare polizze false." },
  { t: 'Richiami ufficiali (UNRAE)', u: 'https://richiami.unraeservizi.com/',
    d: 'Banca dati pubblica dei richiami di sicurezza: cerca con il numero di telaio (VIN) dalla carta di circolazione.' },
  { t: 'Richiami airbag Takata (MIT)', u: 'https://www.mit.gov.it/documentazione/campagne-di-richiamo-airbag-takata-verifica-ora-se-il-tuo-veicolo-e-coinvolto',
    d: 'Verifica se la tua auto e coinvolta: serve il VIN. Esiste anche il richiamo "Stop Drive" (non guidare).' },
];

// Indirizzi controllati il 10/12/2026 con una ricerca web. Non e stato trovato un libretto d'uso scaricabile ufficiale
// per la Tipo (solo altri modelli sul sito Fiat Aftersales) ne per la up! (Volkswagen Italia non risulta offrirlo): non inventati.
export const BRAND_LINKS = {
  Fiat: [
    { t: 'Sito Fiat Italia', u: 'https://www.fiat.it/', d: 'Sito ufficiale: concessionari, assistenza e accessori.' },
    { t: 'Libretti d\'uso Fiat (Aftersales)', u: 'https://aftersales.fiat.com/elum/', d: 'Archivio ufficiale dei libretti di uso e manutenzione: cerca "Tipo". Se il tuo modello non c\'e, usa il libretto cartaceo in auto.' },
    { t: 'Richiami Fiat (elenco AlVolante)', u: 'https://www.alvolante.it/problemi/fiat', d: 'Elenco dei richiami ufficiali dei costruttori per Fiat.' },
    { t: 'Albo richiami Fiat (SicurAUTO)', u: 'https://www.sicurauto.it/albo-richiami/fiat', d: 'Richiami per modello, aggiornati ogni settimana (non cerca per telaio).' },
  ],
  Volkswagen: [
    { t: 'Sito Volkswagen Italia', u: 'https://www.volkswagen.it/', d: 'Sito ufficiale: concessionari e assistenza. Il libretto d\'uso digitale non risulta scaricabile: usa quello cartaceo in auto o chiedilo al concessionario.' },
    { t: 'Richiami Volkswagen (elenco AlVolante)', u: 'https://www.alvolante.it/problemi/volkswagen', d: 'Elenco dei richiami ufficiali dei costruttori per Volkswagen.' },
    { t: 'Albo richiami Volkswagen (SicurAUTO)', u: 'https://www.sicurauto.it/albo-richiami/volkswagen/', d: 'Richiami per modello, aggiornati ogni settimana (non cerca per telaio).' },
  ],
};

export function brandOf(vehicleName) {
  return Object.keys(BRAND_LINKS).find((b) => vehicleName.includes(b)) || null;
}
