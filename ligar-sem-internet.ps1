# Robo do site da Nova Kasa SEM INTERNET e SEM o Claude.
# Liga o site neste PC (porta 8792). Abre no PC e nos celulares do mesmo Wi-Fi.
# Uso: dois cliques em "SITE NOVA KASA SEM INTERNET" (ou roda sozinho ao ligar o PC, com -Silencioso).
param([switch]$Silencioso)
$ErrorActionPreference = 'SilentlyContinue'
$pasta = $PSScriptRoot
$porta = 8792
$py = (Get-Command python -ErrorAction SilentlyContinue).Source
if (-not $py) { $py = Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe' }

# Ja esta ligado? Entao so abre.
$ligado = $false
try { $r = Invoke-WebRequest "http://127.0.0.1:$porta/" -UseBasicParsing -TimeoutSec 2; $ligado = ($r.StatusCode -eq 200) } catch {}
if (-not $ligado) {
  Start-Process $py -ArgumentList "`"$pasta\servidor_local.py`"", $porta -WindowStyle Hidden
  for ($i = 0; $i -lt 15 -and -not $ligado; $i++) { Start-Sleep 1; try { $ligado = ((Invoke-WebRequest "http://127.0.0.1:$porta/" -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200) } catch {} }
}
if ($Silencioso) { exit 0 }

$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -match '^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))' -and $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -First 1).IPAddress
Write-Host ''
if ($ligado) {
  Write-Host '  Site da Nova Kasa LIGADO neste computador (nao precisa de internet).' -ForegroundColor Green
  Write-Host "  Neste PC:      http://localhost:$porta   (painel: http://localhost:$porta/admin.html)"
  if ($ip) { Write-Host "  No celular, no mesmo Wi-Fi:  http://$($ip):$porta" -ForegroundColor Cyan }
  Write-Host '  Sem internet o mapa mostra so os pedacos ja vistos antes.'
  Start-Process "http://localhost:$porta"
} else {
  Write-Host '  Nao consegui ligar o site. Confira se o Python esta instalado.' -ForegroundColor Red
}
Start-Sleep 6
