#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/config.sh
require_account

DISTRIBUTION_ID="$(ssm_value deploy/distribution-id)"
if [[ -z "$DISTRIBUTION_ID" ]]; then
  echo "No hay distribución registrada en SSM; corre primero deploy/infra.sh." >&2
  exit 1
fi

if [[ -z "${SKIP_BUILD:-}" ]]; then
  log "Build del front y de las obras"
  pnpm run media:build
  VITE_API_BASE_URL=/api/v1 pnpm --filter frontend build
fi

log "Subida a s3://${FRONT_BUCKET}"
awsp s3 sync frontend/dist/assets "s3://${FRONT_BUCKET}/assets" --delete \
  --cache-control "public, max-age=31536000, immutable"
awsp s3 sync frontend/dist "s3://${FRONT_BUCKET}" --delete --exclude "assets/*" --exclude index.html \
  --cache-control "public, max-age=3600"
awsp s3 cp frontend/dist/index.html "s3://${FRONT_BUCKET}/index.html" \
  --cache-control "no-cache" --content-type "text/html; charset=utf-8"

log "Subida a s3://${MEDIA_BUCKET}/media/products"
awsp s3 sync media/products "s3://${MEDIA_BUCKET}/media/products" --delete \
  --exclude "*" --include "*.webp" --cache-control "public, max-age=31536000, immutable"

log "Invalidación de CloudFront"
awsp cloudfront create-invalidation --distribution-id "$DISTRIBUTION_ID" --paths "/index.html" "/" --query Invalidation.Id --output text
DOMAIN="$(awsp cloudfront get-distribution --id "$DISTRIBUTION_ID" --query Distribution.DomainName --output text)"
log "Front publicado en https://${DOMAIN}"
