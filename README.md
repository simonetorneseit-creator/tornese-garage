# Tornese Garage — analisi auto (sola lettura)

App per leggere stato ed errori dell'auto tramite un adattatore OBD-II (ELM327 e compatibili), prima di portarla dal meccanico,
e per tenere sotto controllo scadenze e pagamenti. Piloti: Giovanni e Simone. Auto: Fiat Tipo (2015), Volkswagen up! 1.0 benzina (2019).

**Indirizzo dell'app:** https://simonetorneseit-creator.github.io/tornese-garage/


L'app e' **solo lettura**. Ogni comando passa da `js/obd/safety.js`, che ammette solo i servizi OBD 01, 02, 03, 07, 09, 0A.
Cancellazione codici (04), controllo componenti, scritture, codifiche e servizi UDS sono **bloccati nel codice** e coperti da test.

## Accesso, registro e protezioni
- **All'avvio** si sceglie il pilota (Giovanni / Simone), con PIN facoltativo (6-10 cifre, salvato solo come hash PBKDF2; blocco progressivo dopo 5 errori), pulsante **Esci**, blocco automatico dopo 10 minuti di inattivita (non scatta mentre l'auto e collegata) e avvisi all'accesso su tentativi falliti, backup importati e anomalie dall'ultima volta. Poi si apre la **Configurazione**.
- **Registro** (scheda "Registro"): chi, cosa e quando (accessi, letture, connessioni, modifiche a scadenze/pagamenti, PIN, backup). Le voci sono concatenate con SHA-256: una modifica o cancellazione nel mezzo viene rilevata ("Verifica integrità"). Esportabile in .json/.csv e incluso nel backup.
- **Contro la manomissione del codice:** Content-Security-Policy (nessuno script esterno, nessuna connessione verso altri siti), niente `eval` né script inline, tutto l'output e' "escapato", anti-clickjacking, controllo di integrita dei file all'avvio (`integrity.json`, generato da `scripts/make-integrity.ps1`).
- **Limiti onesti:** i dati stanno nel browser del PC e non sono cifrati; il PIN impedisce l'uso casuale, non protegge da chi ha il PC in mano. Il registro locale puo' essere cancellato del tutto da chi ha accesso al PC (per questo va archiviato con il backup). Chi ha accesso in scrittura al luogo da cui si pubblica l'app puo' cambiare anche `integrity.json`: la difesa vera e' proteggere quell'account (verifica in due passaggi, nessun altro con permessi).

## Avvio (nessuna installazione)
```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```
Poi apri http://localhost:8080/ in **Chrome o Edge**. Test automatici: http://localhost:8080/tests/

Dopo OGNI modifica al codice: aumenta `js/version.js` e rilancia `powershell -ExecutionPolicy Bypass -File scripts\make-integrity.ps1`.

## Cosa c'e'
- **Diagnosi:** dati live, codici errore con descrizione, freeze frame, prontezza emissioni, analisi, report, storico e confronto letture. Simulatore integrato.
- **Documenti:** scadenze (bollo, RCA, revisione, tagliando…) con importo, pagato/da pagare, ripetizione, storico pagamenti, promemoria (banner + notifiche + file .ics), checklist, link ai servizi ufficiali.
- **Collegamento:** USB / Bluetooth classico (Web Serial, PC) e Bluetooth LE (Web Bluetooth, PC/Android).

## Stato
| Parte | Stato |
|---|---|
| Parsing, DTC, PID, prontezza, analisi, scadenze, pagamenti, promemoria, registro, PIN, blocco automatico, avvisi | Fatto, 46 test automatici passati |
| Interfaccia e flusso pilota → configurazione | Provati nel browser con il simulatore |
| Collegamento USB / BLE reale | Scritto, **mai provato con un adattatore vero** |
| Pubblicazione online e installazione come app | Online su GitHub Pages; service worker attivo e file integri verificati nel browser di prova. "Installa app" su Chrome/Edge **da provare sui vostri PC** |
| Aggiornamento del software tra le due case | Automatico: ogni modifica pubblicata arriva ai PC con internet |
| Sincronizzazione dei dati tra le due case | **Da decidere** (ora i dati restano su ciascun PC; vedi sotto) |
| Sezione manutenzioni con elenchi a tendina | Da fare, in attesa dei file con le manutenzioni gia fatte |
| Database codici | Solo ~90 codici generici piu comuni |

## Sincronizzazione tra le due case (proposta)
- **Software:** pubblicare l'app a un indirizzo web (es. GitHub Pages) e installarla su entrambi i PC da Chrome/Edge ("Installa app"). Il service worker prende l'ultima versione ogni volta che c'e' internet, quindi una modifica fatta da una parte arriva all'altra senza reinstallare. La versione si vede in fondo alla pagina.
- **Dati** (letture, scadenze, pagamenti, registro): ora restano su ciascun PC. Per averli uguali nelle due case serve un archivio online condiviso (con account e regole di accesso) oppure, come soluzione semplice, lo scambio del file di backup. Da decidere insieme.

## Installazione (Windows e Android)
Setup per Windows (`dist\TorneseGarage-Setup.exe`, costruito con `setup-windows\make-setup.ps1`) e installazione su Android dal browser: vedi [docs/INSTALLAZIONE.md](docs/INSTALLAZIONE.md).
