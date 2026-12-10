# Reinstalla i blocchi anti-fuga di dati su commit e push (gli hook di git non fanno parte del repository):
# da eseguire su ogni PC dove si lavora al codice.  powershell -ExecutionPolicy Bypass -File scripts\install-hooks.ps1
$root = Split-Path $PSScriptRoot -Parent
$hooks = Join-Path $root '.git\hooks'
New-Item -ItemType Directory -Force -Path $hooks | Out-Null
$lf = "`n"
[IO.File]::WriteAllText((Join-Path $hooks 'pre-commit'), '#!/bin/sh' + $lf + 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "scripts/privacy-check.ps1" -Quiet || { echo "COMMIT BLOCCATO: dati privati rilevati."; exit 1; }' + $lf)
[IO.File]::WriteAllText((Join-Path $hooks 'pre-push'), '#!/bin/sh' + $lf + 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "scripts/privacy-check.ps1" -History -Quiet || { echo "PUSH BLOCCATO: dati privati rilevati."; exit 1; }' + $lf)
Write-Host 'Hook installati: pre-commit e pre-push.'
