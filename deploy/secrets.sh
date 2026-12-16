#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/config.sh"
require_account

ENV_FILE="${ENV_FILE:-.env}"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "No encuentro ${ENV_FILE}; pásalo con ENV_FILE=/ruta/.env" >&2
  exit 1
fi

from_env() {
  grep -E "^$1=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- | sed -E "s/^\"(.*)\"\$/\1/; s/^'(.*)'\$/\1/"
}

put() {
  awsp ssm put-parameter --name "${SSM_PREFIX}/$1" --type "$2" --value "$3" --overwrite >/dev/null
  echo "  ${SSM_PREFIX}/$1 (${2})"
}

put_secret_once() {
  if [[ -n "$(ssm_value "$1")" ]]; then
    echo "  ${SSM_PREFIX}/$1 ya existe, se conserva"
  else
    put "$1" SecureString "$(openssl rand -hex 32)"
  fi
}

log "Llaves de la pasarela desde ${ENV_FILE}"
for name in ACQUIRER_PUBLIC_KEY ACQUIRER_PRIVATE_KEY ACQUIRER_INTEGRITY_SECRET ACQUIRER_EVENTS_SECRET; do
  value="$(from_env "$name")"
  if [[ -z "$value" ]]; then
    echo "Falta ${name} en ${ENV_FILE}" >&2
    exit 1
  fi
  put "$name" SecureString "$value"
done

log "Secretos generados"
put_secret_once ORIGIN_VERIFY_SECRET
put_secret_once DB_PASSWORD
put_secret_once DB_MIGRATION_PASSWORD
put_secret_once ORDER_TOKEN_SECRET

log "Configuración"
put NODE_ENV String production
put PORT String 3000
put DB_PORT String 5432
put DB_NAME String pixel_coffee
put DB_USER String pixel_app
put DB_MIGRATION_USER String pixel
put DB_SSL String true
put DB_SSL_CA_PATH String /app/certs/rds-global-bundle.pem
put PAYMENT_PROVIDER String acquirer
api_url="$(from_env ACQUIRER_API_URL)"
if [[ -z "$api_url" ]]; then
  echo "Falta ACQUIRER_API_URL en ${ENV_FILE}" >&2
  exit 1
fi
put ACQUIRER_API_URL String "$api_url"
display_name="$(from_env ACQUIRER_DISPLAY_NAME)"
if [[ -n "$display_name" ]]; then
  put ACQUIRER_DISPLAY_NAME String "$display_name"
fi
put MEDIA_BASE_URL String /media
put SERVE_MEDIA String false
put TRUST_PROXY String true
put RECONCILIATION_ENABLED String true
