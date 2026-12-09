# Genera integrity.json: impronta SHA-256 di tutti i file dell'app. Da rieseguire dopo OGNI modifica.
#   powershell -ExecutionPolicy Bypass -File scripts\make-integrity.ps1
$root = Split-Path $PSScriptRoot -Parent
$files = @('index.html', 'sw.js', 'manifest.webmanifest') +
  (Get-ChildItem (Join-Path $root 'css'), (Join-Path $root 'js'), (Join-Path $root 'assets') -Recurse -File |
    ForEach-Object { $_.FullName.Substring($root.Length + 1).Replace('\', '/') })
$version = (Select-String -Path (Join-Path $root 'js\version.js') -Pattern "APP_VERSION = '([^']+)'").Matches[0].Groups[1].Value
$map = [ordered]@{}
foreach ($f in ($files | Sort-Object)) {
  $map[$f] = (Get-FileHash -Algorithm SHA256 -Path (Join-Path $root $f)).Hash.ToLower()
}
$json = [ordered]@{ version = $version; generated = (Get-Date).ToUniversalTime().ToString('s') + 'Z'; files = $map } | ConvertTo-Json -Depth 4
[IO.File]::WriteAllText((Join-Path $root 'integrity.json'), $json, (New-Object Text.UTF8Encoding $false))
Write-Host "integrity.json aggiornato: $($map.Count) file, versione $version"
