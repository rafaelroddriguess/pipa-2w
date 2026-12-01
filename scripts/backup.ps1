# Backup do PIPA no Windows (Docker Desktop). Rode na pasta do projeto:
#   powershell -ExecutionPolicy Bypass -File scripts\backup.ps1
# Para agendar todo dia, use o Agendador de Tarefas do Windows apontando para este arquivo.
param([string]$Pasta = ".\backups")
$ErrorActionPreference = "Stop"
$destino = Join-Path $Pasta ("pipa-" + (Get-Date -Format "yyyy-MM-dd_HHmm"))
New-Item -ItemType Directory -Force -Path $destino | Out-Null
docker compose exec -T db pg_dump --format=custom --no-owner -U pipa pipa -f /tmp/banco.dump
docker compose cp db:/tmp/banco.dump (Join-Path $destino "banco.dump")
docker compose cp app:/dados/anexos (Join-Path $destino "anexos")
Write-Host "Backup salvo em $destino"
