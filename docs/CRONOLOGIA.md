# Cronologia

## 09/12/2026
- Creata l'app (JavaScript puro, nessun build): lettura OBD-II in sola lettura (codici, dati live, freeze frame, prontezza), simulatore, analisi, report, storico e confronto letture.
- Grafica "Tornese Garage" con illustrazioni SVG proprie.
- Sezione Documenti: scadenze, pagamenti pagato/da pagare, promemoria (banner, notifiche, .ics), checklist, link ufficiali verificati, backup.
- Accesso con pilota (Giovanni/Simone) e PIN, pagina di configurazione, registro delle attivita a catena SHA-256, Esci, blocco automatico, avvisi all'accesso, CSP e controllo di integrita dei file.
- Pubblicata su GitHub Pages (repository pubblico `tornese-garage`); ramo `main` protetto da riscrittura e cancellazione. Versioni v0.5.0, v0.5.1, v0.6.0.
- Decisioni: Google Sign-In scartato; sincronizzazione dati rimandata (piano: cartella Drive condivisa, un file cifrato per PC).
- Non verificato: collegamento con adattatore reale, installazione come app su un PC reale, verifica in due passaggi su GitHub.
- Creati calendario (`ROADMAP.md`) e pagine dei task (`docs/tasks/`).
- Calendario rimodulato: Simone in viaggio dal 20 al 23/12 e pausa festivita 24-27/12. T08 (Setup Windows) spostato da lun 21/12 a lun 28/12 e T09 (App Android) da mar 22/12 a mar 29/12; ordine e dipendenze invariati. Aggiornati tabella, pagine, titoli delle issue #8 e #9 e milestone.

## 10/12/2026
- Su richiesta di Simone, anticipato T08/T09: creato il pacchetto di installazione per Windows (`setup-windows/`, `dist/TorneseGarage-Setup.exe` e `.zip`): installa per utente senza amministratore, collegamento Desktop/Start che apre l'app in finestra propria, voce in "App installate", disinstallatore. Provato solo in cartella di prova; non ancora eseguito per davvero ne sul PC di Giovanni. File non firmato.
- Aggiunte icone PNG (192, 512, maskable) e aggiornato il manifest (app v0.6.1, non ancora pubblicata); `scripts/make-icons.ps1`.
- Android: documentate l'installazione dal browser (PWA, BLE) e le opzioni per un APK nativo (Capacitor o PWABuilder); in attesa di decisione perche richiedono installazioni. Vedi `docs/INSTALLAZIONE.md`.
- T01 (adattatore OBD e 2FA GitHub) resta aperto: era il task di oggi.
- Pubblicata la v0.6.1 (icone PNG per Android). Adattatore OBD non ancora acquistabile: lavoro sull'app senza auto collegata.
- v0.7.0 (solo locale): nuova scheda "Auto" con le caratteristiche tecniche per ogni auto (identificazione, motore e trasmissione, fluidi, pneumatici, batteria, assicurazione, note; elenchi a tendina), compilata al X% e salvata nel backup; valori iniziali solo quelli dichiarati da Simone (marca, modello, anno, benzina); controllo del VIN; collegamenti per marca (Fiat, Volkswagen) verificati con ricerca web e collegamenti personali (solo https, modifiche nel registro). In Documenti resta il solo calcolo della revisione.
- Non trovati e quindi NON inseriti: un libretto d'uso scaricabile ufficiale per la Tipo e per la up!, e le pagine ufficiali dei richiami di Fiat e Volkswagen Italia.
- Pubblicata la v0.7.0 (scheda Auto).
- v0.8.0 (solo locale): scheda **Manutenzioni** (T03 anticipato). Storico con filtri, modulo con elenchi a tendina (lavoro, chi lo ha eseguito, dove acquistato), modifica/eliminazione, "ultima volta per lavoro" con km e mesi trascorsi, spese per anno (manutenzione, bollo, assicurazione, revisione), esportazione CSV per Excel, importazione da file con anteprima e senza sovrascrivere nulla.
- Valutati e importabili i due registri Excel di Simone (Fiat Tipo: 42 interventi + 14 pagamenti; VW up!: 21 interventi + 18 pagamenti), convertiti con `scripts/xlsx-manutenzioni.ps1` nel file locale `dati-privati/import-manutenzioni.json` (contiene targa e telaio: ignorato da git, mai pubblicare). Il file riempie anche la scheda Auto (targa, VIN, kW/CV, olio, filtri, batteria, distribuzione, prezzo e data di acquisto) e imposta le scadenze di bollo, RCA e revisione.
- Anomalie del file originale segnalate nell'app come "da verificare": importi scritti in celle con formato data (illeggibili o letti come importo), date scritte come testo, voci senza km o senza data, importi "??", righe con le virgolette di ripetizione. Immatricolazione Tipo: 16/02/2016 (l'etichetta dell'auto dice 2015).
- Regola di privacy di Simone: nulla di personale online. Aggiunti `scripts/privacy-check.ps1` (cerca nei file e nella cronologia i valori reali letti da `dati-privati/`, oltre a targhe, VIN, e-mail, IBAN, codici fiscali e file vietati) e `scripts/install-hooks.ps1`; hook di git su commit e push attivi su questo PC (provati: un commit con una targa vera e stato rifiutato). Controllati repository, cronologia, issue e sito pubblico: nessun dato privato.
- T02 (database codici e regole di analisi), v0.8.1 solo locale: `DTC_DB` ampliato con codici generici SAE J2012 (P0xxx) e U0xxx di rete CAN, solo con significato standard certo (nessun codice Fiat/VW specifico). Aggiunte regole in italiano in `js/analysis.js` per bobine, detonazione, EGR, turbo, minimo, termostato, ventola, pressione olio, temperatura olio, cambio (P07xx) e rete CAN. Test aggiunti in `tests/index.html` (sezione DTC). Test eseguiti in browser su localhost: 71 superati, 0 falliti. Non pubblicato: in attesa di conferma di Simone per il push; issue #2 ancora aperta.
