#!/usr/bin/env bash
# Backup do PIPA: banco (pg_dump) + anexos, numa pasta com data e hora.
# Uso: scripts/backup.sh [pasta-destino]          (padrão: ./backups)
# Sem Docker (banco instalado direto): PIPA_SEM_DOCKER=1 DATABASE_URL=... ANEXOS_DIR=... scripts/backup.sh
set -euo pipefail
DESTINO="${1:-./backups}/pipa-$(date +%Y-%m-%d_%H%M)"
mkdir -p "$DESTINO"
if [[ "${PIPA_SEM_DOCKER:-0}" == "1" ]]; then
  pg_dump --format=custom --no-owner "$DATABASE_URL" > "$DESTINO/banco.dump"
  cp -r "${ANEXOS_DIR:-./dados/anexos}" "$DESTINO/anexos" 2>/dev/null || mkdir -p "$DESTINO/anexos"
else
  docker compose exec -T db pg_dump --format=custom --no-owner -U pipa pipa > "$DESTINO/banco.dump"
  docker compose cp app:/dados/anexos "$DESTINO/anexos"
fi
echo "Backup salvo em $DESTINO"
