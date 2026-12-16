#!/usr/bin/env bash
set -euo pipefail

IMAGE="$1"
REGION=us-east-1
PREFIX=/pixel-coffee
ENV_FILE=/etc/pixel-coffee.env
CONTAINER=pixel-coffee-api
EDGE=pixel-coffee-edge
EDGE_DIR=/etc/pixel-coffee-edge
NETWORK=pixel-coffee
REGISTRY="${IMAGE%%/*}"

umask 077
SETUP_ENV="$(mktemp)"
trap 'rm -f "$SETUP_ENV"' EXIT
aws ssm get-parameters-by-path --region "$REGION" --path "$PREFIX" --with-decryption \
  --query 'Parameters[].[Name,Value]' --output text \
  | while IFS=$'\t' read -r name value; do printf '%s=%s\n' "${name##*/}" "$value"; done > "$SETUP_ENV"
grep -v '^DB_MIGRATION_' "$SETUP_ENV" > "${ENV_FILE}.next"
mv "${ENV_FILE}.next" "$ENV_FILE"

aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$REGISTRY" >/dev/null
docker pull --quiet "$IMAGE" >/dev/null
docker pull --quiet postgres:17-alpine >/dev/null

docker run -i --rm --env-file "$SETUP_ENV" postgres:17-alpine sh -c \
  'PGPASSWORD="$DB_MIGRATION_PASSWORD" exec psql "host=$DB_HOST port=$DB_PORT user=$DB_MIGRATION_USER dbname=$DB_NAME sslmode=require" -v ON_ERROR_STOP=1 -q' <<'SQL'
\getenv app_user DB_USER
\getenv app_password DB_PASSWORD
SELECT NOT EXISTS (SELECT FROM pg_roles WHERE rolname = :'app_user') AS missing \gset
\if :missing
CREATE ROLE :"app_user" LOGIN;
\endif
ALTER ROLE :"app_user" PASSWORD :'app_password';
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE :"DBNAME" TO :"app_user";
GRANT USAGE ON SCHEMA public TO :"app_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"USER" IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO :"app_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"USER" IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO :"app_user";
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO :"app_user";
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO :"app_user";
SQL

docker run --rm --env-file "$SETUP_ENV" "$IMAGE" node node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js
docker run --rm --env-file "$SETUP_ENV" "$IMAGE" node dist/database/seed.js
rm -f "$SETUP_ENV"

docker network inspect "$NETWORK" >/dev/null 2>&1 || docker network create "$NETWORK" >/dev/null
docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
docker run -d --name "$CONTAINER" --restart unless-stopped --env-file "$ENV_FILE" --network "$NETWORK" -p 3000:3000 \
  --log-opt max-size=10m --log-opt max-file=3 "$IMAGE" >/dev/null

start_edge() {
  local domain="$1"
  if [[ ! "$domain" =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$ ]]; then
    echo "ORIGIN_DOMAIN no es un nombre de dominio válido" >&2
    return 1
  fi
  mkdir -p "$EDGE_DIR"
  printf '%s {\n\treverse_proxy %s:3000 {\n\t\theader_up X-Forwarded-For {http.request.header.X-Forwarded-For}\n\t}\n}\n' "$domain" "$CONTAINER" > "${EDGE_DIR}/Caddyfile.next"
  if cmp -s "${EDGE_DIR}/Caddyfile.next" "${EDGE_DIR}/Caddyfile" && [[ "$(docker inspect -f '{{.State.Running}}' "$EDGE" 2>/dev/null)" == "true" ]]; then
    rm -f "${EDGE_DIR}/Caddyfile.next"
    return 0
  fi
  mv "${EDGE_DIR}/Caddyfile.next" "${EDGE_DIR}/Caddyfile"
  chmod 755 "$EDGE_DIR"
  chmod 644 "${EDGE_DIR}/Caddyfile"
  docker pull --quiet caddy:2-alpine >/dev/null
  docker rm -f "$EDGE" >/dev/null 2>&1 || true
  docker run -d --name "$EDGE" --restart unless-stopped --network "$NETWORK" -p 80:80 -p 443:443 \
    -v "${EDGE_DIR}:/etc/caddy:ro" -v pixel-coffee-edge:/data \
    --log-opt max-size=10m --log-opt max-file=3 caddy:2-alpine >/dev/null
  sleep 5
  if [[ "$(docker inspect -f '{{.State.Running}}' "$EDGE" 2>/dev/null)" != "true" ]]; then
    docker logs --tail 30 "$EDGE"
    echo "El proxy TLS no arrancó" >&2
    return 1
  fi
  echo "Proxy TLS arriba para ${domain}"
}

SECRET="$(grep -E '^ORIGIN_VERIFY_SECRET=' "$ENV_FILE" | cut -d= -f2-)"
ORIGIN_DOMAIN="$(grep -E '^ORIGIN_DOMAIN=' "$ENV_FILE" | cut -d= -f2- || true)"
for _ in $(seq 1 30); do
  if curl -fsS -H "X-Origin-Verify: ${SECRET}" http://localhost:3000/api/v1/health >/dev/null; then
    echo "API sana con ${IMAGE}"
    if [[ -n "$ORIGIN_DOMAIN" ]]; then start_edge "$ORIGIN_DOMAIN"; fi
    docker image prune -af --filter "until=24h" >/dev/null || true
    exit 0
  fi
  sleep 2
done
docker logs --tail 50 "$CONTAINER"
echo "La API no respondió en /api/v1/health" >&2
exit 1
