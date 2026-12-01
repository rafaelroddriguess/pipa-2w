# Restaura um backup do PIPA no Windows (Docker Desktop). ATENÇÃO: substitui todo o banco atual.
#   powershell -ExecutionPolicy Bypass -File scripts\restaurar.ps1 .\backups\pipa-AAAA-MM-DD_HHMM
param([Parameter(Mandatory = $true)][string]$Origem)
$ErrorActionPreference = "Stop"
docker compose stop app
docker compose cp (Join-Path $Origem "banco.dump") db:/tmp/banco.dump
docker compose exec -T db dropdb -U pipa --if-exists pipa
docker compose exec -T db createdb -U pipa pipa
docker compose exec -T db pg_restore --no-owner -U pipa -d pipa /tmp/banco.dump
docker compose cp (Join-Path $Origem "anexos\.") app:/dados/anexos
docker compose start app
Write-Host "Restauração concluída a partir de $Origem"
