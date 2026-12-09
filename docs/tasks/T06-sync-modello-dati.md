# T06 — Sincronizzazione Drive, parte 1: modello dati

**Data prevista:** gio 17/12/2026 · **Stato:** da fare · **Dipende da:** —

## Obiettivo
Rendere i dati unibili: id stabili, data di modifica e identificativo del dispositivo.

## Passi
1. Aggiungere a storico, scadenze, pagamenti, manutenzioni: id, updatedAt, deviceId.
2. Scrivere la funzione di unione (ultima modifica vince, conflitti nel registro).
3. Registro con catena separata per dispositivo.
4. Test dell'unione con dati simulati dei due PC.

## Fine quando
Unione provata con test, senza perdere dati.

## Note
Vedi il piano in memoria: un file cifrato per PC, nessun file scritto da due PC.

## Per aprire la sessione
Incolla: "Leggi CLAUDE.md, ROADMAP.md e solo questa pagina (T06-sync-modello-dati.md). Lavora solo su questo task."
