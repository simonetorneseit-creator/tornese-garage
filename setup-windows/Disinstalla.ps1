# Tornese Garage — disinstallazione. Rimuove collegamenti, voce in "App installate" e cartella del programma.
# NON cancella i dati dell'app (letture, scadenze, pagamenti, registro): stanno nel browser.
# Per cancellarli: impostazioni del browser > dati dei siti > simonetorneseit-creator.github.io.
param(
  [string]$InstallDir = $PSScriptRoot,
  [switch]$Silent
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
function Say([string]$msg) { if ($Silent) { Write-Host $msg } else { [void][System.Windows.Forms.MessageBox]::Show($msg, 'Tornese Garage', 'OK', 'Information') } }

try {
  $cfgPath = Join-Path $InstallDir 'install.json'
  $test = $false
  if (Test-Path $cfgPath) {
    $cfg = Get-Content $cfgPath -Raw | ConvertFrom-Json
    $test = [bool]$cfg.test
    foreach ($s in @($cfg.shortcuts)) {
      if ($s -and (Test-Path $s)) {
        Remove-Item $s -Force
        $dir = Split-Path $s -Parent
        if ((Split-Path $dir -Leaf) -eq 'Tornese Garage' -and -not (Get-ChildItem $dir -Force)) { Remove-Item $dir -Force }
      }
    }
  }
  if (-not $test) { Remove-Item 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\TorneseGarage' -Recurse -Force -ErrorAction SilentlyContinue }
  # la cartella contiene questo script: viene eliminata subito dopo la chiusura
  $target = (Resolve-Path $InstallDir).Path
  Start-Process -WindowStyle Hidden -FilePath cmd.exe -ArgumentList "/c ping 127.0.0.1 -n 3 >nul & rmdir /s /q `"$target`""
  Say "Tornese Garage e stato disinstallato.`n`nI dati dell'app (letture, scadenze, pagamenti) restano nel browser."
} catch {
  Say ("Disinstallazione non riuscita:`n" + $_.Exception.Message)
  exit 1
}
