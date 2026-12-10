# Controllo anti-fuga di dati personali: NIENTE di cio che riguarda le auto o le persone deve finire online.
# Cerca nel repository (file gia tracciati e nuovi non ignorati) e, con -History, in tutta la cronologia di git:
#   - i valori reali letti da dati-privati\import-manutenzioni.json (targhe, telai, nomi di persone/officine, indirizzi)
#   - modelli generici: targhe italiane, VIN, e-mail, IBAN, codice fiscale (con elenco di valori finti ammessi)
#   - file che non devono mai essere pubblicati (dati-privati, xlsx, csv, file di importazione, dist)
# Esce con codice 1 se trova qualcosa. NON stampa mai i valori trovati interi (solo mascherati).
#   powershell -ExecutionPolicy Bypass -File scripts\privacy-check.ps1 [-History] [-Quiet] [-SelfTest]
param([switch]$History, [switch]$Quiet, [switch]$SelfTest)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root
$found = New-Object System.Collections.ArrayList
function Mask([string]$s) { if ($s.Length -le 3) { return '***' }; return $s.Substring(0, 2) + ('*' * ($s.Length - 3)) + $s.Substring($s.Length - 1) }
function Add-Finding([string]$msg) { [void]$found.Add($msg) }

# ---- valori sensibili reali (dal file privato, se presente)
$sensitive = @()
$priv = Join-Path $root 'dati-privati\import-manutenzioni.json'
$allowGeneric = @('CASA', 'VOLKSWAGEN', 'INTERNET', 'ON LINE', 'EBAY', 'AMAZON', 'FIAT', 'TAGLIANDO', 'POSTE ITALIANE', 'BANCA FINECO')
if (Test-Path $priv) {
  $j = [IO.File]::ReadAllText($priv, [Text.Encoding]::UTF8) | ConvertFrom-Json
  foreach ($vn in $j.vehicles.PSObject.Properties.Name) {
    $v = $j.vehicles.$vn
    foreach ($x in @($v.plate, $v.spec.vin)) { if ($x) { $sensitive += [string]$x } }
    foreach ($r in @($v.maintenance) + @($v.payments)) {
      foreach ($x in @($r.by)) { $t = ([string]$x).Trim(); if ($t.Length -ge 5 -and ($allowGeneric -notcontains $t.ToUpper())) { $sensitive += $t } }
      $s = ([string]$r.shop).Trim(); if ($s -match '\bVIA\b|\d{2,}' -and $s.Length -ge 6) { $sensitive += $s }
    }
  }
  $sensitive = @($sensitive | Sort-Object -Unique)
} elseif (-not $Quiet) { Write-Host 'Nota: dati-privati\import-manutenzioni.json non trovato: controllo solo i modelli generici.' }

# ---- 1) file che non devono essere tracciati
$tracked = @(git ls-files)
foreach ($f in $tracked) {
  if ($f -match '^(dati-privati|dist)/' -or $f -match '\.(xlsx|xls|csv|bak)$' -or $f -match 'import-manutenzioni' -or $f -match '(^|/)\.env') { Add-Finding "file vietato tracciato da git: $f" }
}

# ---- 2) contenuto dei file (tracciati + nuovi non ignorati)
$files = @(git ls-files -co --exclude-standard) | Sort-Object -Unique
$binExt = '\.(png|ico|exe|zip|jpg|jpeg|gif|woff2?)$'
$fakeVin = @('ZFA31200000SIM001', 'WVWZZZ1JZ3W386752')   # valori di prova inventati usati nei test
$fakePlate = @('AB123CD', 'ZZ999ZZ', 'XX000XX')
$fakeMail = @('noreply@anthropic.com')
foreach ($f in $files) {
  if ($f -match $binExt -or -not (Test-Path $f -PathType Leaf)) { continue }
  $text = [IO.File]::ReadAllText((Join-Path $root $f), [Text.Encoding]::UTF8)
  foreach ($val in $sensitive) { if ($text.IndexOf($val, [StringComparison]::OrdinalIgnoreCase) -ge 0) { Add-Finding "$f contiene un dato privato ($(Mask $val))" } }
  if ($f -ne 'scripts/privacy-check.ps1') {
    foreach ($m in [regex]::Matches($text, '\b[A-HJ-NPR-Z0-9]{17}\b')) { $x = $m.Value; if ($x -match '\d' -and $x -match '[A-Z]' -and $fakeVin -notcontains $x -and $f -ne 'integrity.json') { Add-Finding "$f contiene un possibile telaio/VIN ($(Mask $x))" } }
    foreach ($m in [regex]::Matches($text, '\b[A-Z]{2}\d{3}[A-Z]{2}\b')) { if ($fakePlate -notcontains $m.Value) { Add-Finding "$f contiene una possibile targa ($(Mask $m.Value))" } }
    foreach ($m in [regex]::Matches($text, '[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}')) { $x = $m.Value; if ($x -notmatch 'noreply|@example\.' -and $fakeMail -notcontains $x) { Add-Finding "$f contiene un indirizzo e-mail ($(Mask $x))" } }
    foreach ($m in [regex]::Matches($text, '\bIT\d{2}[A-Z]\d{10}[0-9A-Z]{12}\b')) { Add-Finding "$f contiene un possibile IBAN ($(Mask $m.Value))" }
    foreach ($m in [regex]::Matches($text, '\b[A-Z]{6}\d{2}[A-EHLMPR-T]\d{2}[A-Z]\d{3}[A-Z]\b')) { Add-Finding "$f contiene un possibile codice fiscale ($(Mask $m.Value))" }
  }
}

# ---- 3) cronologia git (opzionale, piu lenta)
if ($History) {
  foreach ($val in $sensitive) {
    $hits = @(git log --all --oneline "-S$val" -i)
    if ($hits.Count) { Add-Finding "la cronologia git contiene un dato privato ($(Mask $val)) in $($hits.Count) commit: va riscritta prima di pubblicare" }
  }
  foreach ($e in @(git log --all --format='%ae' | Sort-Object -Unique)) { if ($e -and $e -notmatch 'noreply') { Add-Finding "commit con e-mail personale ($(Mask $e))" } }
}

# ---- prova automatica: un file con un dato finto-reale deve essere bloccato
if ($SelfTest) {
  $tmp = Join-Path $root 'zz-privacy-selftest.tmp'
  try {
    [IO.File]::WriteAllText($tmp, "prova AB1" + "23CD no; questa e una targa ZX" + "987YW e un telaio WAUZZZ8K9AA" + "123456")
    $r = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $PSCommandPath -Quiet 2>&1
    if ($LASTEXITCODE -eq 1) { Write-Host 'SelfTest OK: il controllo blocca i dati privati.'; Remove-Item $tmp -Force; exit 0 }
    Write-Host 'SelfTest FALLITO: il controllo non ha bloccato un dato di prova.'; exit 2
  } finally { if (Test-Path $tmp) { Remove-Item $tmp -Force } }
}

if ($found.Count) {
  Write-Host "BLOCCATO: $($found.Count) problema/i di privacy" -ForegroundColor Red
  $found | Select-Object -First 30 | ForEach-Object { Write-Host "  - $_" }
  exit 1
}
if (-not $Quiet) { Write-Host "Privacy OK: nessun dato privato nei file ($($files.Count) controllati)$(if ($History) { ' e nella cronologia' }). Valori sensibili cercati: $($sensitive.Count)." }
exit 0
