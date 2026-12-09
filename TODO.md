# Tornese Garage — prossimi task

Aggiornato il 09/12/2026. Versione online: v0.6.0 (https://simonetorneseit-creator.github.io/tornese-garage/).

## Da fare, in ordine
1. **Manutenzioni** (in attesa dei file di Simone): importare lo storico degli interventi gia fatti; nuova sezione con elenco, filtri per auto e modulo per aggiungerne di nuovi con elenchi a tendina (tipo di intervento, km, data, officina, costo, note). Valutare promemoria collegati ai chilometri e alle scadenze.
2. **Adattatore OBD**: scegliere e comprare (consigliati: vLinker MC+ o OBDLink CX, circa 40-110 euro, da verificare sulle schede), poi prima prova di collegamento reale su una delle due auto. Il collegamento USB/Bluetooth e' scritto ma mai provato.
3. **Sicurezza GitHub** (a cura di Simone): controllare che la verifica in due passaggi sia attiva su https://github.com/settings/security.
4. **Installazione sul PC di Giovanni**: aprire l'indirizzo in Chrome/Edge, "Installa app", scegliere il profilo Giovanni e impostare il PIN. Verificare che il service worker funzioni anche li.
5. **Sincronizzazione dati tra le due case** (rimandata): cartella Google Drive condivisa con Drive per computer, un file cifrato per ogni PC, unione in lettura, registro condiviso con catena per dispositivo. Serve che Giovanni usi il suo account Google solo per accedere a Drive.
6. **Piu codici e regole**: ampliare il database dei codici guasto (oggi ~90 generici); codici specifici Fiat e VW; lettura in sola lettura delle altre centraline (ABS, airbag, cambio) via UDS, solo se l'adattatore lo consente.
7. **Setup vero e proprio** (idea del 09/12/2026): programma di installazione per Windows (eseguibile con installer, aggiornamenti automatici, firma del codice) invece del solo "Installa app" del browser. Richiede di installare Node o simili; da decidere con Simone cosa installare.
8. **App Android** (idea del 09/12/2026): stesso codice impacchettato per Android (es. Capacitor), con Bluetooth Low Energy per l'adattatore. Valutare se bastano le funzioni web gia presenti o serve il codice nativo; iPhone solo con adattatore BLE/Wi-Fi e account sviluppatore a pagamento, quindi per ultimo.
9. **Opzionali**: cifratura dei dati locali con il PIN (con backup cifrato), icone PNG per l'installazione, registro non cancellabile (richiede archivio online).

## Decisioni gia prese
- Solo lettura, sempre: mai cancellare codici ne scrivere sulla centralina.
- Google Sign-In scartato; accesso con pilota + PIN da 6-10 cifre, blocco dopo 10 minuti di inattivita.
- Ogni pubblicazione online va confermata da Simone a ogni versione.
- Dopo ogni modifica: aumentare `js/version.js`, rilanciare `scripts/make-integrity.ps1`, provare `tests/` su localhost.
