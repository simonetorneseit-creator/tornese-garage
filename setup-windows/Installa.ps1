# Tornese Garage — installazione per Windows (per utente, NON richiede diritti di amministratore).
# Crea il collegamento sul Desktop e nel menu Start che apre l'app in una finestra propria (Edge o Chrome),
# e registra la disinstallazione in "Impostazioni > App". L'app resta online e si aggiorna da sola;
# dopo il primo avvio funziona anche senza internet (service worker).
param(
  [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'TorneseGarage'),
  [string]$Url = 'https://simonetorneseit-creator.github.io/tornese-garage/',
  [ValidateSet('auto', 'edge', 'chrome')][string]$Browser = 'auto',
  [switch]$Test,    # prova: nessun collegamento su Desktop/Start e nessuna voce nel registro
  [switch]$Silent   # niente finestre di messaggio
)
$ErrorActionPreference = 'Stop'
$SetupVersion = '1.0.0'
Add-Type -AssemblyName System.Windows.Forms

function Say([string]$msg, [string]$icon = 'Information') {
  if ($Silent) { Write-Host $msg } else { [void][System.Windows.Forms.MessageBox]::Show($msg, 'Tornese Garage', 'OK', $icon) }
}
function Find-Browser([string]$pref) {
  $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  $chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  switch ($pref) { 'edge' { $edge } 'chrome' { $chrome } default { if ($edge) { $edge } else { $chrome } } }
}

try {
  $exe = Find-Browser $Browser
  if (-not $exe) { Say "Serve Microsoft Edge o Google Chrome (il collegamento all'adattatore OBD funziona solo con questi). Installane uno e riprova." 'Error'; exit 1 }

  New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
  Copy-Item (Join-Path $PSScriptRoot 'Disinstalla.ps1') $InstallDir -Force
  Copy-Item (Join-Path $PSScriptRoot 'tornese-garage.ico') $InstallDir -Force
  $ico = Join-Path $InstallDir 'tornese-garage.ico'

  $folders = if ($Test) { @(Join-Path $InstallDir 'test-collegamenti') }
             else { @([Environment]::GetFolderPath('Desktop'), (Join-Path ([Environment]::GetFolderPath('Programs')) 'Tornese Garage')) }
  $sh = New-Object -ComObject WScript.Shell
  $links = @()
  foreach ($f in $folders) {
    New-Item -ItemType Directory -Force -Path $f | Out-Null
    $p = Join-Path $f 'Tornese Garage.lnk'
    $l = $sh.CreateShortcut($p)
    $l.TargetPath = $exe
    $l.Arguments = "--app=$Url"
    $l.IconLocation = $ico
    $l.WorkingDirectory = $InstallDir
    $l.Description = 'Tornese Garage: diagnosi auto in sola lettura'
    $l.Save()
    $links += $p
  }

  [ordered]@{ setupVersion = $SetupVersion; url = $Url; browser = $exe; installDir = $InstallDir; shortcuts = $links; test = [bool]$Test } |
    ConvertTo-Json | Set-Content -Path (Join-Path $InstallDir 'install.json') -Encoding UTF8

  if (-not $Test) {
    $k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\TorneseGarage'
    New-Item -Path $k -Force | Out-Null
    $vals = @{
      DisplayName = 'Tornese Garage'; DisplayVersion = $SetupVersion; Publisher = 'Tornese Garage'
      InstallLocation = $InstallDir; DisplayIcon = $ico
      UninstallString = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$InstallDir\Disinstalla.ps1`""
    }
    foreach ($n in $vals.Keys) { Set-ItemProperty -Path $k -Name $n -Value $vals[$n] }
    Set-ItemProperty -Path $k -Name NoModify -Value 1 -Type DWord
    Set-ItemProperty -Path $k -Name NoRepair -Value 1 -Type DWord
  }

  Say "Installazione completata.`n`nTrovi 'Tornese Garage' sul Desktop e nel menu Start. Si apre in una finestra propria (con $(Split-Path $exe -Leaf)).`n`nI tuoi dati restano nel browser e non vengono toccati dall'installazione." 'Information'
  exit 0
} catch {
  Say ("Installazione non riuscita:`n" + $_.Exception.Message) 'Error'
  exit 1
}
