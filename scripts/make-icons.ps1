# Genera le icone PNG dell'app (quadrante con lancetta, disegnato qui) per il manifest: assets\icon-192.png, icon-512.png, icon-maskable-512.png
#   powershell -ExecutionPolicy Bypass -File scripts\make-icons.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent

function New-Gauge([int]$size, [double]$scale, [bool]$fullBleed) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $navy = [System.Drawing.ColorTranslator]::FromHtml('#0d1424')
  if ($fullBleed) { $g.Clear($navy) } else { $g.Clear([System.Drawing.Color]::Transparent) }
  $u = ($size * $scale) / 64.0
  $o = ($size - 64 * $u) / 2   # centra
  $orange = [System.Drawing.ColorTranslator]::FromHtml('#ff6a2b')
  $cyan = [System.Drawing.ColorTranslator]::FromHtml('#35d0ff')
  $g.FillEllipse((New-Object System.Drawing.SolidBrush $navy), $o + 3 * $u, $o + 3 * $u, 58 * $u, 58 * $u)
  $g.DrawEllipse((New-Object System.Drawing.Pen $orange, (4 * $u)), $o + 3 * $u, $o + 3 * $u, 58 * $u, 58 * $u)
  $arc = New-Object System.Drawing.Pen $cyan, (3 * $u); $arc.DashStyle = 'Dash'
  $g.DrawArc($arc, $o + 10 * $u, $o + 10 * $u, 44 * $u, 44 * $u, 158, 224)
  $needle = New-Object System.Drawing.Pen $orange, (4 * $u); $needle.StartCap = 'Round'; $needle.EndCap = 'Round'
  $g.DrawLine($needle, $o + 32 * $u, $o + 36 * $u, $o + 44 * $u, $o + 21 * $u)
  $g.FillEllipse((New-Object System.Drawing.SolidBrush $orange), $o + 27.5 * $u, $o + 31.5 * $u, 9 * $u, 9 * $u)
  $w = New-Object System.Drawing.Pen ([System.Drawing.Color]::WhiteSmoke), (3 * $u); $w.StartCap = 'Round'; $w.EndCap = 'Round'
  $g.DrawLine($w, $o + 17 * $u, $o + 49 * $u, $o + 47 * $u, $o + 49 * $u)
  $g.Dispose()
  return $bmp
}
(New-Gauge 192 1.0 $false).Save((Join-Path $root 'assets\icon-192.png'), [System.Drawing.Imaging.ImageFormat]::Png)
(New-Gauge 512 1.0 $false).Save((Join-Path $root 'assets\icon-512.png'), [System.Drawing.Imaging.ImageFormat]::Png)
# "maskable": sfondo pieno e disegno ridotto al 70% (Android lo ritaglia in cerchio o altre forme)
(New-Gauge 512 0.7 $true).Save((Join-Path $root 'assets\icon-maskable-512.png'), [System.Drawing.Imaging.ImageFormat]::Png)
Get-ChildItem (Join-Path $root 'assets') -Filter 'icon-*.png' | ForEach-Object { '{0} {1:N0} byte' -f $_.Name, $_.Length }
