#!/usr/bin/env bash
# Restaura um backup feito por backup.sh. ATENÇÃO: substitui todo o banco atual.
# Uso: scripts/restaurar.sh ./backups/pipa-AAAA-MM-DD_HHMM
set -euo pipefail
ORIGEM="$1"
if [[ "${PIPA_SEM_DOCKER:-0}" == "1" ]]; then
  pg_restore --no-owner --dbname "$DATABASE_URL" "$ORIGEM/banco.dump"
  mkdir -p "${ANEXOS_DIR:-./dados/anexos}" && cp -r "$ORIGEM/anexos/." "${ANEXOS_DIR:-./dados/anexos}/"
else
  # o app cria as tabelas ao subir; recria o banco vazio antes de restaurar
  docker compose stop app
  docker compose exec -T db dropdb -U pipa --if-exists pipa
  docker compose exec -T db createdb -U pipa pipa
  docker compose exec -T db pg_restore --no-owner -U pipa -d pipa < "$ORIGEM/banco.dump"
  docker compose cp "$ORIGEM/anexos/." app:/dados/anexos
  docker compose start app
fi
echo "Restauração concluída a partir de $ORIGEM"
