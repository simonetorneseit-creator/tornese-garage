# T07 — Sincronizzazione Drive, parte 2: cartella condivisa

**Data prevista:** ven 18/12/2026 · **Stato:** da fare · **Dipende da:** T06; Drive per computer su entrambi i PC

## Obiettivo
Leggere e scrivere i file di sincronizzazione cifrati nella cartella Drive condivisa.

## Passi
1. 'Collega cartella' con File System Access (Chrome/Edge).
2. Un file per PC, cifrato (AES-GCM) con chiave condivisa derivata da una passphrase.
3. Sincronizzazione all'apertura e ogni pochi minuti; stato visibile nell'interfaccia.
4. Prova con due cartelle diverse sullo stesso PC.

## Fine quando
Due profili si allineano; nessuna copia in conflitto.

## Note
Chrome richiede di riconfermare l'accesso alla cartella a ogni avvio. La passphrase va conservata: senza, i file non si recuperano.

## Per aprire la sessione
Incolla: "Leggi CLAUDE.md, ROADMAP.md e solo questa pagina (T07-sync-cartella-drive.md). Lavora solo su questo task."
