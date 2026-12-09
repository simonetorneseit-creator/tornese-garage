# T10 — Altre centraline in sola lettura (UDS)

**Data prevista:** lun 11/01/2027 (provvisoria) · **Stato:** da fare · **Dipende da:** T05

## Obiettivo
Leggere in sola lettura i codici di ABS, airbag, cambio e altre centraline di Fiat e VW.

## Passi
1. Verificare cosa risponde davvero con l'adattatore.
2. Aggiungere i soli servizi UDS di lettura (es. lettura DTC) alla lista consentita, con test.
3. Descrizioni dei codici da fonti verificabili.

## Fine quando
Lettura funzionante su almeno una centralina per auto.

## Note
Nessuna scrittura, nessuna codifica, nessuna routine. Ogni servizio nuovo va aggiunto esplicitamente a safety.js con test.

## Per aprire la sessione
Incolla: "Leggi CLAUDE.md, ROADMAP.md e solo questa pagina (T10-altre-centraline.md). Lavora solo su questo task."
