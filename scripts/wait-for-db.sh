#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/.."
for _ in $(seq 1 30); do
  if scripts/compose.sh exec -T db pg_isready -h 127.0.0.1 -U pixel -d pixel_coffee >/dev/null 2>&1; then
    exit 0
  fi
  sleep 1
done
echo "Postgres no respondió a tiempo"
exit 1
