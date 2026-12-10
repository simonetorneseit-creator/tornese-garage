# Tornese Garage | Istruzioni per Claude

App di diagnosi auto (OBD-II, SOLA LETTURA), scadenze e manutenzioni di Simone e Giovanni (Fiat Tipo 2015, VW up! 2019). Rispondi in italiano; nomi tecnici in inglese.
Questo progetto e **separato da 1915-RTS**: ignora il suo CLAUDE.md, il suo calendario e il suo repository. Lavora solo in questa cartella.

## Per risparmiare token
1. Leggi `ROADMAP.md` (tabella con le date), non tutto il progetto.
2. Di' in poche righe: task di oggi, task passati ancora aperti, prossimi due. Se uno e rimasto aperto, proponi di spostare il calendario (regole in ROADMAP.md).
3. Apri **solo** la pagina `docs/tasks/Txx-*.md` del task su cui si lavora, piu i file di codice necessari. Non rileggere la cronologia delle conversazioni passate: lo stato e in `docs/CRONOLOGIA.md`, `TODO.md` e nella memoria.
4. A fine task: chiudi la issue con un commento, aggiorna la pagina del task e la CRONOLOGIA.

## Regole fisse
- Mai scrivere sulla centralina: solo servizi di lettura (`js/obd/safety.js`); ogni servizio nuovo va aggiunto con test.
- Niente installazioni (Node, ecc.), push o pubblicazioni senza conferma esplicita di Simone, versione per versione.
- Dopo ogni modifica: `js/version.js` +1, `scripts/make-integrity.ps1`, test su `tests/` (server: `serve.ps1`), commit.
- Non dichiarare "provato" cio che non e stato provato (adattatore reale, installazione su PC reali).
- Niente segreti nel repository (e pubblico).

## Privacy: NIENTE di personale online (regola di Simone, 10/12/2026)
- Il repository e il sito sono pubblici: targhe, telai, nomi di persone e officine, importi, indirizzi, e-mail, storico delle manutenzioni e i file Excel/JSON di importazione **non vanno mai** nel codice, nei commit, nei messaggi, nelle issue, nei test o nella documentazione. Nei test usare solo valori inventati.
- I dati veri stanno solo in `dati-privati/` (ignorata da git) e nel browser dei piloti.
- Prima di ogni commit e di ogni push esegui `scripts/privacy-check.ps1` (con `-History` prima del push). Gli hook di git lo fanno da soli (reinstallabili con `scripts/install-hooks.ps1`): se bloccano, **non aggirarli**: rimuovi il dato e, se e gia nella cronologia, avvisa Simone prima di riscrivere qualsiasi cosa.
- Se un file nuovo potrebbe contenere dati personali, aggiungilo a `.gitignore` prima di crearlo.
