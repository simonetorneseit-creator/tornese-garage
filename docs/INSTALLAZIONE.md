# Installazione — Windows e Android

Aggiornato il 10/12/2026 (app v0.6.1, setup Windows 1.0.0).

## Windows

**Pacchetto:** `dist\TorneseGarage-Setup.exe` (circa 208 KB) e, in alternativa, `dist\TorneseGarage-Setup-Windows.zip` (doppio clic su `Installa.cmd`). La cartella `dist\` non e nel repository: i file si costruiscono con
```powershell
powershell -ExecutionPolicy Bypass -File setup-windows\make-setup.ps1
```
Per darlo a Giovanni: copiare il file `.exe` (o lo `.zip`) nella cartella Drive condivisa.

**Cosa fa il setup**
- Si installa solo per l'utente, **senza diritti di amministratore**.
- Crea "Tornese Garage" sul Desktop e nel menu Start: apre l'app in una finestra propria (Edge, oppure Chrome se manca Edge), con l'icona dell'app.
- Si registra in *Impostazioni > App*, quindi si disinstalla da li (o con `Disinstalla.ps1`).
- L'app resta online e **si aggiorna da sola**; dopo il primo avvio funziona anche senza internet.
- Non copia l'app sul PC e non tocca i dati: letture, scadenze e pagamenti restano nel browser (stesso profilo di Edge/Chrome). La disinstallazione non li cancella.

**Avvisi da aspettarsi**
- Il file non e **firmato**: Windows SmartScreen puo mostrare "Windows ha protetto il PC". Si procede con *Ulteriori informazioni > Esegui comunque*. Per evitarlo serve un certificato di firma del codice (a pagamento): da decidere.
- Alcuni antivirus diffidano dei programmi creati con IExpress che lanciano PowerShell. Se succede, usare lo `.zip`.

**Verificato il 10/12/2026**
- Il `.exe` si crea; estraendolo contiene gli script e l'icona giusti.
- Installazione e disinstallazione di prova (cartella temporanea, senza Desktop ne registro): collegamento corretto verso Edge con `--app=<indirizzo>`, icona corretta, cartella rimossa.
- **Non verificato:** l'esecuzione reale del `.exe` con collegamenti su Desktop/Start e voce in *Impostazioni > App*, e l'installazione sul PC di Giovanni.

## Android

**Opzione A — pronta, senza costruire nulla:** installare l'app dal browser.
1. Su Android aprire Chrome e andare all'indirizzo dell'app (vedi README).
2. Menu (tre puntini) > *Installa app* (o *Aggiungi a schermata Home*).
3. Si apre a schermo intero con la sua icona, anche senza internet dopo il primo avvio.
- L'adattatore OBD si collega con **Bluetooth Low Energy** (non Bluetooth classico ne USB seriale, che Chrome per Android non supporta). Chrome chiedera i permessi Bluetooth.
- **Non provata su un telefono reale.** Le icone PNG (192, 512, maskable) sono state aggiunte al manifest per l'installazione.

**Opzione B — APK nativo** (file `.apk` da installare a mano). Strade possibili, **nessuna ancora iniziata**:
- *Capacitor* in locale: richiede di installare su questo PC Node.js, JDK 17 e Android SDK (alcuni GB). Pro: controllo totale, Bluetooth nativo se serve. Contro: manutenzione.
- *PWABuilder* online: nessuna installazione locale, genera il pacchetto a partire dall'indirizzo pubblico; serve una chiave di firma da custodire (mai nel repository).
- In entrambi i casi l'APK va installato abilitando le "origini sconosciute" e non e firmato da Google Play.

Decisione da prendere con Simone prima di procedere (installazioni = conferma esplicita).

## iPhone
Solo con adattatore BLE o Wi-Fi e, per un'app vera, account sviluppatore a pagamento. Dal browser Safari Web Bluetooth non e disponibile: per ultimo.
