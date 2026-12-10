# Tornese Garage — calendario

Aggiornato il 10/12/2026. Versione online: v0.7.0 (locale v0.8.0). Le issue su GitHub hanno lo stesso numero del task (T03 = issue 3): https://github.com/simonetorneseit-creator/tornese-garage/issues. Una pagina per ogni task in `docs/tasks/`: ogni sessione legge solo la propria.

## Calendario
Sabato libero, domenica facoltativa. Simone e in viaggio dal 20 al 23/12 e le festivita 24-27/12 sono di pausa: nessun task dal 20 al 27/12. Le date "provvisorie" dipendono da qualcosa che non controlliamo (file, consegna dell'adattatore).

| Task | Data | Titolo | Dipende da | Pagina |
|---|---|---|---|---|
| T01 | gio 10/12/2026 | Adattatore OBD e sicurezza GitHub | — | [T01](docs/tasks/T01-adattatore-e-github.md) |
| T02 | ven 11/12/2026 | Database codici guasto e regole di analisi | — | [T02](docs/tasks/T02-database-codici.md) |
| T03 | anticipato al 10/12/2026 (fatto in locale, da pubblicare e importare) | Sezione manutenzioni | file di Simone | [T03](docs/tasks/T03-manutenzioni.md) |
| T04 | mar 15/12/2026 | Installazione sul PC di Giovanni | — | [T04](docs/tasks/T04-installazione-giovanni.md) |
| T05 | mer 16/12/2026 (provvisoria) | Prima prova con l'adattatore reale | T01 consegna | [T05](docs/tasks/T05-prima-prova-obd.md) |
| T06 | gio 17/12/2026 | Sincronizzazione Drive, parte 1: modello dati | — | [T06](docs/tasks/T06-sync-modello-dati.md) |
| T07 | ven 18/12/2026 | Sincronizzazione Drive, parte 2: cartella condivisa | T06 | [T07](docs/tasks/T07-sync-cartella-drive.md) |
| T08 | anticipato al 10/12/2026 (fatto in versione semplice) | Setup Windows con installer | OK per installare Node | [T08](docs/tasks/T08-setup-windows.md) |
| T09 | mar 29/12/2026 (PWA gia pronta; APK da decidere) | App Android | T08, T05 | [T09](docs/tasks/T09-app-android.md) |
| T10 | lun 11/01/2027 (provvisoria) | Altre centraline in sola lettura | T05 | [T10](docs/tasks/T10-altre-centraline.md) |

## Regole di lavoro
- **Inizio di ogni conversazione:** leggere questa tabella, dire in due righe il task di oggi, quelli rimasti aperti e i prossimi due. Non rileggere tutto il progetto: aprire solo la pagina del task.
- **Task saltato o incompleto:** ricordarlo e spostare quello e i successivi in avanti, mantenendo ordine e dipendenze (sabato libero, domenica facoltativa, nessun task dal 20 al 27/12). Aggiornare questa tabella, i titoli delle issue e le date; poi commit.
- **Fine task:** chiudere la issue con un commento su cosa e stato fatto, segnare lo stato nella pagina del task, aggiungere una riga in `docs/CRONOLOGIA.md`.
- **Dopo ogni modifica al codice:** aumentare `js/version.js`, rilanciare `scripts/make-integrity.ps1`, provare `tests/` su localhost, commit. Il push (pubblicazione) lo conferma Simone a ogni versione.
- **Sempre:** solo lettura sull'auto; niente installazioni senza chiedere; niente segreti e **nessun dato personale** nel repository (vedi CLAUDE.md: controllo `scripts/privacy-check.ps1` prima di commit e push).
