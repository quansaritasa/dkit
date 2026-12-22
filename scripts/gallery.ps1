# Serve the gallery on its fixed port (47821, as `make gallery`), live from disk: the page applies CSS edits in place
# and reloads on JS/HTML edits; rerun this script after Go changes. Replaces the gallery server already on the port.
# Usage: pwsh scripts/gallery.ps1 [-Port 47821] [-NoOpen]
param([int]$Port = 47821, [switch]$NoOpen)
$ErrorActionPreference = 'Stop'
$app = Join-Path $PSScriptRoot '..\templates\wails'
$exe = Join-Path $env:TEMP 'dkit-gallery.exe'

Push-Location $app
try { go build -o "$exe.new" ./cmd/web; if ($LASTEXITCODE) { exit $LASTEXITCODE } } finally { Pop-Location }

$old = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
foreach ($id in $old.OwningProcess | Select-Object -Unique) {
  $p = Get-Process -Id $id -ErrorAction SilentlyContinue
  if ($p.Path -ne $exe) { Write-Error "port $Port is held by $($p.Path): pass -Port ..." }
  Stop-Process -Id $id -Force; $p.WaitForExit(5000) | Out-Null
}
Move-Item -Force "$exe.new" $exe
Start-Process -FilePath $exe -ArgumentList '-addr', "127.0.0.1:$Port" -WindowStyle Hidden
$url = "http://127.0.0.1:$Port/gallery.html"
Write-Host "gallery: $url (live from disk)"
if (-not $NoOpen) { Start-Process $url }
