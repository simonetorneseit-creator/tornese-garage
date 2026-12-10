# T02 — Database codici guasto e regole di analisi

**Data prevista:** ven 11/12/2026 · **Stato:** fatto in locale (v0.8.1), test superati su localhost; da pubblicare dopo conferma di Simone (issue #2 ancora aperta) · **Dipende da:** —

## Obiettivo
Ampliare le descrizioni dei codici (oggi circa 90 generici) e le regole di analisi in italiano.

## Passi
1. Aggiungere i codici generici mancanti (P0xxx comuni, U0xxx rete CAN) a `js/obd/dtc.js`.
2. Aggiungere regole in `js/analysis.js` per i gruppi piu frequenti.
3. Test in `tests/index.html`; versione `js/version.js`; `scripts/make-integrity.ps1`.

## Fine quando
Test verdi, nessun codice descritto con significati inventati.

## Note
Usare solo fonti verificabili (SAE J2012 generici). Per i codici specifici Fiat/VW non inventare: segnare 'non presente'.

## Per aprire la sessione
Incolla: "Leggi CLAUDE.md, ROADMAP.md e solo questa pagina (T02-database-codici.md). Lavora solo su questo task."
