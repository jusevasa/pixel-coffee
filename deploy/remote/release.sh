#!/usr/bin/env bash
set -euo pipefail

IMAGE="$1"
REGION=us-east-1
PREFIX=/pixel-coffee
ENV_FILE=/etc/pixel-coffee.env
CONTAINER=pixel-coffee-api
REGISTRY="${IMAGE%%/*}"

umask 077
aws ssm get-parameters-by-path --region "$REGION" --path "$PREFIX" --with-decryption \
  --query 'Parameters[].[Name,Value]' --output text \
  | while IFS=$'\t' read -r name value; do printf '%s=%s\n' "${name##*/}" "$value"; done > "${ENV_FILE}.next"
mv "${ENV_FILE}.next" "$ENV_FILE"

aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$REGISTRY" >/dev/null
docker pull --quiet "$IMAGE" >/dev/null
docker pull --quiet postgres:17-alpine >/dev/null

docker run -i --rm --env-file "$ENV_FILE" postgres:17-alpine sh -c \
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

docker run --rm --env-file "$ENV_FILE" "$IMAGE" node node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js
docker run --rm --env-file "$ENV_FILE" "$IMAGE" node dist/database/seed.js

docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
docker run -d --name "$CONTAINER" --restart unless-stopped --env-file "$ENV_FILE" -p 3000:3000 \
  --log-opt max-size=10m --log-opt max-file=3 "$IMAGE" >/dev/null

SECRET="$(grep -E '^ORIGIN_VERIFY_SECRET=' "$ENV_FILE" | cut -d= -f2-)"
for _ in $(seq 1 30); do
  if curl -fsS -H "X-Origin-Verify: ${SECRET}" http://localhost:3000/api/v1/health >/dev/null; then
    echo "API sana con ${IMAGE}"
    docker image prune -af --filter "until=24h" >/dev/null || true
    exit 0
  fi
  sleep 2
done
docker logs --tail 50 "$CONTAINER"
echo "La API no respondió en /api/v1/health" >&2
exit 1
