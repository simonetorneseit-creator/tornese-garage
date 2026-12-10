# Converte i registri di manutenzione (xlsx) di Simone in un pacchetto di importazione JSON per Tornese Garage.
# L'OUTPUT contiene targa, telaio e storico: va tenuto in dati-privati\ (ignorata da git) e mai pubblicato.
#   powershell -ExecutionPolicy Bypass -File scripts\xlsx-manutenzioni.ps1 -TipoXlsx "...Tipo.xlsx" -UpXlsx "...Up.xlsx"
param(
  [Parameter(Mandatory)][string]$TipoXlsx,
  [Parameter(Mandatory)][string]$UpXlsx,
  [string]$OutFile = ''
)
$ErrorActionPreference = 'Stop'
if (-not $OutFile) { $OutFile = Join-Path (Split-Path $PSScriptRoot -Parent) 'dati-privati\import-manutenzioni.json' }
Add-Type -AssemblyName System.IO.Compression.FileSystem

# ---------- lettura xlsx -> righe con celle tipizzate ----------
function Read-Xlsx([string]$path) {
  $zip = [IO.Compression.ZipFile]::OpenRead($path)
  try {
    function Entry($n) { $e = $zip.Entries | Where-Object { $_.FullName -eq $n }; if (-not $e) { return $null }; $sr = New-Object IO.StreamReader($e.Open(), [Text.Encoding]::UTF8); $t = $sr.ReadToEnd(); $sr.Close(); $t }
    $ss = @()
    $t = Entry 'xl/sharedStrings.xml'
    if ($t) { $x = New-Object Xml.XmlDocument; $x.LoadXml($t); foreach ($si in $x.DocumentElement.ChildNodes) { $ss += (($si.SelectNodes('.//*[local-name()="t"]') | ForEach-Object { $_.InnerText }) -join '') } }
    $dateXf = @()
    $st = Entry 'xl/styles.xml'
    if ($st) {
      $sx = New-Object Xml.XmlDocument; $sx.LoadXml($st)
      $custom = @{}; foreach ($nf in $sx.SelectNodes('//*[local-name()="numFmt"]')) { $custom[[int]$nf.numFmtId] = $nf.formatCode }
      $i = 0
      foreach ($xf in $sx.SelectNodes('//*[local-name()="cellXfs"]/*[local-name()="xf"]')) {
        $id = [int]$xf.numFmtId
        if (($id -ge 14 -and $id -le 22) -or ($id -ge 45 -and $id -le 47) -or ($custom.ContainsKey($id) -and $custom[$id] -match '[dmy]' -and $custom[$id] -notmatch '0\.0')) { $dateXf += $i }
        $i++
      }
    }
    $wb = New-Object Xml.XmlDocument; $wb.LoadXml((Entry 'xl/workbook.xml'))
    $rels = New-Object Xml.XmlDocument; $rels.LoadXml((Entry 'xl/_rels/workbook.xml.rels'))
    $sh = $wb.SelectNodes('//*[local-name()="sheet"]')[0]
    $rid = $sh.GetAttribute('id', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships')
    $target = ($rels.SelectNodes('//*[local-name()="Relationship"]') | Where-Object { $_.Id -eq $rid }).Target
    $sheetPath = if ($target.StartsWith('/')) { $target.TrimStart('/') } else { 'xl/' + $target }
    $sx2 = New-Object Xml.XmlDocument; $sx2.LoadXml((Entry $sheetPath))
    $rows = @{}
    foreach ($row in $sx2.SelectNodes('//*[local-name()="row"]')) {
      $cells = @{}
      foreach ($c in $row.SelectNodes('*[local-name()="c"]')) {
        $col = ($c.r -replace '\d', '')
        $v = $c.SelectSingleNode('*[local-name()="v"]'); $ty = $c.GetAttribute('t')
        if ($ty -eq 's' -and $v) { $cells[$col] = @{ kind = 'text'; text = $ss[[int]$v.InnerText] } }
        elseif ($ty -eq 'inlineStr') { $cells[$col] = @{ kind = 'text'; text = $c.InnerText } }
        elseif ($v -and $v.InnerText -match '^-?\d+(\.\d+)?$') {
          $s = $c.GetAttribute('s'); $num = [double]::Parse($v.InnerText, [Globalization.CultureInfo]::InvariantCulture)
          $isDate = ($s -ne '' -and ($dateXf -contains [int]$s))
          $cells[$col] = @{ kind = $(if ($isDate) { 'date' } else { 'num' }); num = $num }
        }
      }
      $rows[[int]$row.r] = $cells
    }
    return $rows
  } finally { $zip.Dispose() }
}

# ---------- utilita ----------
$culture = [Globalization.CultureInfo]::InvariantCulture
function Clean([string]$s) { if ($null -eq $s) { return '' }; ($s -replace '\s+', ' ').Trim() }
function IsDitto($cell) { if (-not $cell -or $cell.kind -ne 'text') { return $false }; $t = $cell.text; return ($t -match '["″”“]' -and ($t -replace '["″”“\s]', '') -eq '') }
function TextOf($cell) { if (-not $cell) { return '' }; if ($cell.kind -eq 'text') { return (Clean $cell.text) }; if ($cell.kind -eq 'num') { return ([string]$cell.num) }; return '' }
function SerialToIso([double]$n) { ([datetime]'1899-12-30').AddDays($n).ToString('yyyy-MM-dd') }
function Iso([int]$y, [int]$m, [int]$d) { '{0:0000}-{1:00}-{2:00}' -f $y, $m, $d }
function EndOfMonth([int]$y, [int]$m) { Iso $y $m ([datetime]::DaysInMonth($y, $m)) }
$months = @{ GEN = 1; FEB = 2; MAR = 3; APR = 4; MAG = 5; GIU = 6; LUG = 7; AGO = 8; SET = 9; OTT = 10; NOV = 11; DIC = 12 }

function Get-Type([string]$w) {
  $u = $w.ToUpper()
  switch -regex ($u) {
    '^REVISIONE' { return 'Revisione' }
    'ASS\.CONTE|ASSICUR' { return 'Assicurazione' }
    '^BOLLO' { return 'Bollo' }
    'OLIO MOTORE|FILTRO|F\.TRO|TAPPO OLIO' { return 'Olio, filtri e fluidi' }
    'ADDITIVO|ANTIGELO' { return 'Additivi e rabbocchi' }
    'GOMM|INVERS' { return 'Pneumatici' }
    'FRENI' { return 'Freni' }
    'VOLANO|FRIZIONE' { return 'Frizione e volano' }
    'CINGHIA DIST|DISTRIBUZ' { return 'Distribuzione' }
    'BATTERIA' { return 'Batteria' }
    'LAMP|SPAZZOLE' { return 'Luci e tergicristalli' }
    'VERNICIATURA|FARO' { return 'Carrozzeria' }
    'P\.PROPRIETA' { return 'Pratiche e passaggi' }
    'OCTO|BRACCIOLO' { return 'Accessori e dispositivi' }
    'POMPA|SENSORE' { return 'Riparazione' }
    default { return 'Altro' }
  }
}

# ---------- interpretazione delle righe ----------
function Convert-Rows($rows, [int]$firstRow, [string]$vehicleLabel) {
  $prev = @{}                      # ultimo valore non-ditto per colonna
  $recs = New-Object System.Collections.ArrayList
  $notes = New-Object System.Collections.ArrayList
  $skipped = New-Object System.Collections.ArrayList
  $order = 0
  foreach ($rn in ($rows.Keys | Sort-Object { [int]$_ })) {
    if ($rn -lt $firstRow) { continue }
    $row = $rows[$rn]
    $a = TextOf $row['A']
    if ($a -eq '') { continue }
    $hasEFG = ($row.ContainsKey('E') -or $row.ContainsKey('F') -or $row.ContainsKey('G'))
    $hasBCD = ($row.ContainsKey('B') -or $row.ContainsKey('C') -or $row.ContainsKey('D'))
    if (-not $hasEFG) {
      if ($hasBCD) { [void]$notes.Add((@($a, (TextOf $row['C']), (TextOf $row['D'])) | Where-Object { $_ } ) -join ' - ') ; $null = $notes }
      elseif ($a.Length -gt 25) { [void]$notes.Add($a) }
      else { [void]$skipped.Add("riga $rn '$a' (modello vuoto)") }
      continue
    }
    $flags = New-Object System.Collections.ArrayList
    $get = {
      param($col)
      $cell = $row[$col]
      if (IsDitto $cell) { if ($prev.ContainsKey($col)) { return @{ v = $prev[$col]; ditto = $true } } else { return @{ v = $null; ditto = $true } } }
      if ($cell) { $prev[$col] = $cell }
      return @{ v = $cell; ditto = $false }
    }
    $B = & $get 'B'; $C = & $get 'C'; $D = & $get 'D'; $E = & $get 'E'; $G = & $get 'G'; $H = & $get 'H'
    $F = @{ v = $row['F']; ditto = (IsDitto $row['F']) }
    $by = TextOf $B.v; $shop = TextOf $C.v; $detail = TextOf $D.v; $note = TextOf $H.v
    # km
    $km = $null
    if ($E.v -and $E.v.kind -eq 'num') { $km = [int]$E.v.num } elseif ($E.v -and $E.v.kind -eq 'text' -and (Clean $E.v.text) -match '^\d{1,3}([\.\s]\d{3})*$') { $km = [int](($E.v.text -replace '[^\d]', '')) }
    # data
    $date = $null
    if ($G.v) {
      if ($G.v.kind -eq 'date') { $date = SerialToIso $G.v.num }
      elseif ($G.v.kind -eq 'text') {
        $t = Clean $G.v.text
        if ($t -match "^(\d{1,2})-(\d{1,2})-(\d{2})'(\d{2})$") { $date = Iso ([int]('20' + $Matches[4])) ([int]$Matches[2]) ([int]$Matches[1]); [void]$flags.Add("data scritta come testo ('$t'): letta $date") }
        elseif ($t -match '^(\d{1,2})[-/\.](\d{1,2})[-/\.](\d{4})$') { $date = Iso ([int]$Matches[3]) ([int]$Matches[2]) ([int]$Matches[1]) }
        else { [void]$flags.Add("data non leggibile: '$t'") }
      }
    }
    if (-not $date -and $km -and $recs.Count -gt 0) {
      $p = $recs[$recs.Count - 1]
      if ($p.date -and $p.km -eq $km) { $date = $p.date; [void]$flags.Add('data ereditata dalla riga precedente (stesso km)') }
    }
    if (-not $date) { [void]$flags.Add('data mancante nel file') }
    if (-not $km -and ((Get-Type $a) -notin @('Bollo', 'Assicurazione', 'Revisione'))) { [void]$flags.Add('km mancanti nel file') }
    # importo
    $amount = $null
    $fc = $F.v
    if ($F.ditto) { [void]$flags.Add('importo incluso nella voce precedente (ditto)') }
    elseif ($fc) {
      if ($fc.kind -eq 'date') {
        if ($fc.num -lt 1000) { $amount = [double]$fc.num; [void]$flags.Add("importo da verificare: la cella era formattata come data, letto $($fc.num) euro") }
        else { [void]$flags.Add("importo illeggibile: la cella contiene la data $(SerialToIso $fc.num) (forse un prezzo scritto come 'gg,mm')") }
      } elseif ($fc.kind -eq 'num') { $amount = [math]::Round([double]$fc.num, 2) }
      else {
        $ft = Clean $fc.text
        if ($ft -match 'GRATIS') { $amount = 0; [void]$flags.Add('gratis') }
        elseif ($ft -match '^[\?/]+$') { [void]$flags.Add("importo sconosciuto ('$ft')") }
        else {
          $n = ($ft -replace '[€\s\?]', '')
          if ($n -match '^\d+([\.,]\d+)?$') { $amount = [math]::Round([double]::Parse(($n -replace ',', '.'), $culture), 2); if ($ft -match '\?') { [void]$flags.Add("importo incerto ('$ft')") } }
          else { [void]$flags.Add("importo non interpretato: '$ft'") }
        }
      }
    }
    if ($amount -eq 0 -and -not ($flags -contains 'gratis')) { [void]$flags.Add('importo 0: incluso in altra voce o gratuito') }
    $order++
    [void]$recs.Add([ordered]@{
      row = $rn; order = $order; date = $date; km = $km; type = (Get-Type $a); what = $a; by = $by; shop = $shop; detail = $detail
      amount = $amount; note = $note; flags = @($flags)
    })
  }
  return @{ recs = $recs; notes = $notes; skipped = $skipped }
}

function Parse-Expiry([string]$note) {
  if ($note -match 'SCADE\s+(?:IL\s+)?(\d{1,2})-(\d{1,2})-(\d{4})') { return Iso ([int]$Matches[3]) ([int]$Matches[2]) ([int]$Matches[1]) }
  if ($note -match 'SCADE\s+(?:IL\s+)?(\d{1,2})-(\d{4})') { return EndOfMonth ([int]$Matches[2]) ([int]$Matches[1]) }
  if ($note -match 'SCADE\s+([A-Z]{3})[A-Z]*\.?\s+(\d{4})') { $m = $months[$Matches[1]]; if ($m) { return EndOfMonth ([int]$Matches[2]) $m } }
  return $null
}
function Money($n) { if ($null -eq $n) { return '' }; return ('{0:0.00}' -f $n).Replace('.', ',') }

function Build-Vehicle($recs, $notes, [hashtable]$info) {
  $maint = @(); $payments = @(); $items = @()
  $adminLabel = @{ Bollo = 'Bollo auto'; Assicurazione = 'Assicurazione RCA'; Revisione = 'Revisione' }
  foreach ($r in $recs) {
    if ($adminLabel.ContainsKey($r.type)) {
      $payments += [ordered]@{ item = $adminLabel[$r.type]; due = ''; amount = (Money $r.amount); paidOn = $r.date; km = $r.km; shop = $r.shop; note = $(if ($r.by) { ($r.note + ' [eseguito da ' + $r.by + ']').Trim() } else { $r.note }); flags = $r.flags }
    } else {
      $maint += [ordered]@{ date = $r.date; km = $r.km; type = $r.type; what = $r.what; by = $r.by; shop = $r.shop; detail = $r.detail; amount = $r.amount; note = $r.note; flags = $r.flags; order = $r.order }
    }
  }
  # scadenze: dall'ultima registrazione di ogni tipo amministrativo
  foreach ($t in 'Bollo', 'Assicurazione', 'Revisione') {
    $last = $recs | Where-Object { $_.type -eq $t -and $_.date } | Sort-Object { $_.date } | Select-Object -Last 1
    if ($last) {
      $exp = Parse-Expiry $last.note
      $items += [ordered]@{ label = $adminLabel[$t]; date = $exp; note = "Dal file: ultimo pagamento $(Money $last.amount) euro il $($last.date)$(if ($last.note) { ' (' + $last.note + ')' })" }
    }
  }
  return @{ maintenance = $maint; payments = $payments; items = $items }
}

# ---------- Fiat Tipo ----------
$tRows = Read-Xlsx $TipoXlsx
$t1 = TextOf $tRows[1]['A']; $t2 = TextOf $tRows[2]['A']
$tp = Convert-Rows $tRows 4 'Fiat Tipo'
$tv = Build-Vehicle $tp.recs $tp.notes @{}
$tipoSpec = [ordered]@{}
if ($t1 -match 'TARGA=([A-Z0-9]+)') { $tipoPlate = $Matches[1] }
if ($t1 -match 'KW\s*(\d+)\s*\(CV\.?\s*([\d,\.]+)\)') { $tipoSpec.kw = $Matches[1]; $tipoSpec.cv = [string][math]::Round([double]::Parse(($Matches[2] -replace ',', '.'), $culture)) }
if ($t1 -match 'EURO\s*(\w+)') { $tipoSpec.euro = 'Euro ' + $Matches[1].ToLower().Replace('6b', '6b'); $euroRaw = $Matches[1] }
if ($t2 -match 'IMMATR\.\s*(\d{2})-(\d{2})-(\d{4})') { $tipoReg = Iso ([int]$Matches[3]) ([int]$Matches[2]) ([int]$Matches[1]) }
if ($t2 -match 'Comprata\s+Il\s+(\d{2})-(\d{2})-(\d{4})') { $tipoSpec.acquisto = Iso ([int]$Matches[3]) ([int]$Matches[2]) ([int]$Matches[1]) }
if ($t2 -match 'TELAIO\s*N°?=\s*([A-HJ-NPR-Z0-9]{17})') { $tipoSpec.vin = $Matches[1] }
if ($t2 -match '€\s*([\d\.]+),(\d{2})') { $tipoSpec.prezzoAcquisto = (($Matches[1] -replace '\.', '') + ',' + $Matches[2]) }

# ---------- VW up! ----------
$uRows = Read-Xlsx $UpXlsx
$u1 = TextOf $uRows[1]['A']; $u2 = TextOf $uRows[2]['A']
$up = Convert-Rows $uRows 4 'VW up!'
$uv = Build-Vehicle $up.recs $up.notes @{}
$upSpec = [ordered]@{}
if ($u1 -match '\b([A-Z]{2}\d{3}[A-Z]{2})\b') { $upPlate = $Matches[1] }
if ($u1 -match '(\d+)\s*KW\s*\(CV\.?\s*(\d+)\)') { $upSpec.kw = $Matches[1]; $upSpec.cv = $Matches[2] }
if ($u2 -match 'IMMATRICOLATA\s+(\d{2})-(\d{2})-(\d{2,4})') { $yy = [int]$Matches[3]; if ($yy -lt 100) { $yy += 2000 }; $upReg = Iso $yy ([int]$Matches[2]) ([int]$Matches[1]) }
if ($u2 -match 'VIN=\s*([A-HJ-NPR-Z0-9]{17})') { $upSpec.vin = $Matches[1] }

# ---------- dati tecnici dedotti dalle righe (ultimo valore noto) ----------
function Last-Detail($recs, [string]$pattern) { $recs | Where-Object { $_.what -match $pattern -and $_.detail } | Select-Object -Last 1 }
$o = Last-Detail $tp.recs '^OLIO MOTORE'; if ($o) { $tipoSpec.olioTipo = $o.detail }
$tipoSpec.olioLitri = '4,8'
$g = Last-Detail $tp.recs 'GOMME'; if ($g) { $tipoSpec.gomme = '225/45 ZR17' }
$bt = Last-Detail $tp.recs 'BATTERIA'; if ($bt) { $tipoSpec.batteria = $bt.detail; $tipoSpec.batteriaData = $bt.date }
$tipoSpec.distribuzione = 'Cinghia'
$tipoSpec.alimentazione = 'Diesel'
$tipoSpec.versione = 'Opening Edition'
$tipoSpec.cilindrata = '1598'
$ricTipo = @()
foreach ($p in @(@('Filtro olio', '^ ?FILTRO OLIO'), @('Filtro aria', '^ ?FILTRO ARIA'), @('Filtro abitacolo', '^ ?FILTRO CLIMA'), @('Filtro gasolio', '^F\.TRO NAFTA'))) {
  $x = Last-Detail $tp.recs $p[1]; if ($x) { $ricTipo += ($p[0] + ': ' + $x.detail) }
}
if ($g) { $ricTipo += ('Pneumatici: ' + $g.detail) }
if ($ricTipo) { $tipoSpec.ricambi = ($ricTipo -join '; ') }

$uo = Last-Detail $up.recs '^OLIO MOTORE'; if ($uo) { $upSpec.olioTipo = $uo.detail -replace '\s*3L$', ''; $upSpec.olioLitri = '3' }
$ug = Last-Detail $up.recs '^GOMME'
$ricUp = @()
foreach ($p in @(@('Filtro olio', '^ ?FILTRO OLIO'), @('Filtro abitacolo', '^ ?FILTRO CLIMA'))) {
  $x = Last-Detail $up.recs $p[1]; if ($x) { $ricUp += ($p[0] + ': ' + $x.detail) }
}
if ($ug) { $ricUp += ('Pneumatici: ' + $ug.detail) }
if ($ricUp) { $upSpec.ricambi = ($ricUp -join '; ') }
$upSpec.alimentazione = 'Benzina'
$upSpec.versione = '1.0 BlueMotion Technology'

function Max-Km($recs) { $m = 0; foreach ($r in $recs) { if ($r.km -and $r.km -gt $m) { $m = $r.km } }; return $(if ($m) { $m } else { $null }) }
$lastRevTipo = ($tp.recs | Where-Object { $_.type -eq 'Revisione' -and $_.date } | Sort-Object { $_.date } | Select-Object -Last 1).date
$lastRevUp = ($up.recs | Where-Object { $_.type -eq 'Revisione' -and $_.date } | Sort-Object { $_.date } | Select-Object -Last 1).date

$pkg = [ordered]@{
  app = 'tornese-garage'; kind = 'import-v1'; createdAt = (Get-Date).ToUniversalTime().ToString('s') + 'Z'
  sources = @((Split-Path $TipoXlsx -Leaf), (Split-Path $UpXlsx -Leaf))
  vehicles = [ordered]@{
    'Fiat Tipo (2015)' = [ordered]@{
      plate = $tipoPlate; reg = $tipoReg; lastRev = $lastRevTipo; km = (Max-Km $tp.recs)
      spec = $tipoSpec; items = $tv.items; payments = $tv.payments; maintenance = $tv.maintenance
      importNotes = @($tp.notes) + @("Intestazione: $t1", "Intestazione: $t2")
    }
    'Volkswagen up! 1.0 benzina (2019)' = [ordered]@{
      plate = $upPlate; reg = $upReg; lastRev = $lastRevUp; km = (Max-Km $up.recs)
      spec = $upSpec; items = $uv.items; payments = $uv.payments; maintenance = $uv.maintenance
      importNotes = @($up.notes) + @("Intestazione: $u1", "Intestazione: $u2")
    }
  }
}
New-Item -ItemType Directory -Force -Path (Split-Path $OutFile -Parent) | Out-Null
[IO.File]::WriteAllText($OutFile, ($pkg | ConvertTo-Json -Depth 8), (New-Object Text.UTF8Encoding $false))

# ---------- rapporto (senza dati personali) ----------
foreach ($k in $pkg.vehicles.Keys) {
  $v = $pkg.vehicles[$k]
  $fl = @($v.maintenance + $v.payments | Where-Object { $_.flags.Count -gt 0 })
  "{0}: {1} interventi, {2} pagamenti amministrativi, {3} scadenze, km max {4}, {5} voci con avvisi" -f $k, $v.maintenance.Count, $v.payments.Count, $v.items.Count, $v.km, $fl.Count
}
"Scritto: $OutFile"
"Righe saltate (Tipo): " + (($tp.skipped) -join '; ')
"Righe saltate (Up): " + (($up.skipped) -join '; ')
