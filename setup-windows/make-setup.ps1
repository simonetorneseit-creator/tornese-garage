# Costruisce il pacchetto di installazione Windows in dist\ (Setup.exe con IExpress, incluso in Windows, e uno .zip).
#   powershell -ExecutionPolicy Bypass -File setup-windows\make-setup.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$here = $PSScriptRoot
$root = Split-Path $here -Parent
$dist = Join-Path $root 'dist'
$stage = Join-Path $env:TEMP 'tg-setup-build'
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force -Path $stage | Out-Null

# ---- icona: quadrante con lancetta, disegnata qui (nessuna immagine esterna)
function New-Gauge([int]$s) {
  $bmp = New-Object System.Drawing.Bitmap $s, $s
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::Transparent)
  $u = $s / 64.0
  $orange = [System.Drawing.ColorTranslator]::FromHtml('#ff6a2b')
  $cyan = [System.Drawing.ColorTranslator]::FromHtml('#35d0ff')
  $g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#0d1424'))), 3 * $u, 3 * $u, 58 * $u, 58 * $u)
  $ring = New-Object System.Drawing.Pen $orange, (4 * $u)
  $g.DrawEllipse($ring, 3 * $u, 3 * $u, 58 * $u, 58 * $u)
  $arc = New-Object System.Drawing.Pen $cyan, (3 * $u)
  $arc.DashStyle = 'Dash'
  $g.DrawArc($arc, 10 * $u, 10 * $u, 44 * $u, 44 * $u, 158, 224)
  $needle = New-Object System.Drawing.Pen $orange, (4 * $u)
  $needle.StartCap = 'Round'; $needle.EndCap = 'Round'
  $g.DrawLine($needle, 32 * $u, 36 * $u, 44 * $u, 21 * $u)
  $g.FillEllipse((New-Object System.Drawing.SolidBrush $orange), 27.5 * $u, 31.5 * $u, 9 * $u, 9 * $u)
  $white = New-Object System.Drawing.Pen ([System.Drawing.Color]::WhiteSmoke), (3 * $u)
  $white.StartCap = 'Round'; $white.EndCap = 'Round'
  $g.DrawLine($white, 17 * $u, 49 * $u, 47 * $u, 49 * $u)
  $g.Dispose()
  return $bmp
}
$sizes = 256, 64, 48, 32, 16
$pngs = foreach ($s in $sizes) {
  $b = New-Gauge $s
  $m = New-Object IO.MemoryStream
  $b.Save($m, [System.Drawing.Imaging.ImageFormat]::Png)
  , $m.ToArray()
}
$ms = New-Object IO.MemoryStream
$bw = New-Object IO.BinaryWriter $ms
$bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $dim = if ($sizes[$i] -ge 256) { 0 } else { $sizes[$i] }
  $bw.Write([byte]$dim); $bw.Write([byte]$dim); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([uint16]1); $bw.Write([uint16]32)
  $bw.Write([uint32]$pngs[$i].Length); $bw.Write([uint32]$offset)
  $offset += $pngs[$i].Length
}
foreach ($p in $pngs) { $bw.Write($p) }
$bw.Flush()
[IO.File]::WriteAllBytes((Join-Path $stage 'tornese-garage.ico'), $ms.ToArray())

Copy-Item (Join-Path $here 'Installa.ps1'), (Join-Path $here 'Disinstalla.ps1') $stage

# ---- Setup.exe con IExpress
$exeTmp = Join-Path $env:TEMP 'TorneseGarage-Setup.exe'
$exeOut = Join-Path $dist 'TorneseGarage-Setup.exe'
if (Test-Path $exeTmp) { Remove-Item $exeTmp -Force }
if (Test-Path $exeOut) { Remove-Item $exeOut -Force }
$sed = @"
[Version]
Class=IEXPRESS
SEDVersion=3
[Options]
PackagePurpose=InstallApp
ShowInstallProgramWindow=0
HideExtractAnimation=1
UseLongFileName=1
InsideCompressed=0
CAB_FixedSize=0
CAB_ResvCodeSigning=0
RebootMode=N
InstallPrompt=%InstallPrompt%
DisplayLicense=%DisplayLicense%
FinishMessage=%FinishMessage%
TargetName=%TargetName%
FriendlyName=%FriendlyName%
AppLaunched=%AppLaunched%
PostInstallCmd=%PostInstallCmd%
AdminQuietInstCmd=%AdminQuietInstCmd%
UserQuietInstCmd=%UserQuietInstCmd%
SourceFiles=SourceFiles
[Strings]
InstallPrompt=
DisplayLicense=
FinishMessage=
TargetName=$exeTmp
FriendlyName=Tornese Garage - Installazione
AppLaunched=cmd /c powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File Installa.ps1
PostInstallCmd=<None>
AdminQuietInstCmd=
UserQuietInstCmd=
FILE0="Installa.ps1"
FILE1="Disinstalla.ps1"
FILE2="tornese-garage.ico"
[SourceFiles]
SourceFiles0=$stage\
[SourceFiles0]
%FILE0%=
%FILE1%=
%FILE2%=
"@
$sedPath = Join-Path $stage 'setup.sed'
$sed = $sed -replace "`r?`n", "`r`n"   # IExpress vuole fine riga CRLF
[IO.File]::WriteAllText($sedPath, $sed, [Text.Encoding]::ASCII)
$p = Start-Process -FilePath "$env:WINDIR\System32\iexpress.exe" -ArgumentList '/N /Q setup.sed' -WorkingDirectory $stage -Wait -PassThru   # percorso relativo + cartella di lavoro: altrimenti IExpress fallisce in silenzio
if (-not (Test-Path $exeTmp)) { throw "IExpress non ha creato il file (codice $($p.ExitCode))" }
New-Item -ItemType Directory -Force -Path $dist | Out-Null
Copy-Item $exeTmp $exeOut -Force

# ---- zip alternativo (per chi preferisce non eseguire un .exe): doppio clic su Installa.cmd
$zipDir = Join-Path $dist 'zip'
if (Test-Path $zipDir) { Remove-Item $zipDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $zipDir | Out-Null
Copy-Item (Join-Path $stage '*') $zipDir -Include 'Installa.ps1', 'Disinstalla.ps1', 'tornese-garage.ico'
Set-Content -Path (Join-Path $zipDir 'Installa.cmd') -Encoding ASCII -Value "@echo off`r`npowershell.exe -NoProfile -ExecutionPolicy Bypass -File `"%~dp0Installa.ps1`""
$zipOut = Join-Path $dist 'TorneseGarage-Setup-Windows.zip'
if (Test-Path $zipOut) { Remove-Item $zipOut -Force }
Compress-Archive -Path (Join-Path $zipDir '*') -DestinationPath $zipOut
Remove-Item $zipDir -Recurse -Force

Get-ChildItem $dist -File | ForEach-Object { '{0}  {1:N0} byte  SHA256 {2}' -f $_.Name, $_.Length, (Get-FileHash $_.FullName -Algorithm SHA256).Hash }
