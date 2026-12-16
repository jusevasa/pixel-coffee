#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/config.sh
require_account

TAG="${IMAGE_TAG:-$(git rev-parse --short=12 HEAD)}"
IMAGE="${ECR_REGISTRY}/${ECR_REPOSITORY}:${TAG}"
INSTANCE_ID="$(ssm_value deploy/instance-id)"
if [[ -z "$INSTANCE_ID" ]]; then
  echo "No hay instancia registrada en SSM; corre primero deploy/infra.sh." >&2
  exit 1
fi

if [[ -z "${SKIP_BUILD:-}" ]]; then
  log "Imagen ${IMAGE}"
  BUILDER="${CONTAINER_TOOL:-podman}"
  awsp ecr get-login-password | "$BUILDER" login --username AWS --password-stdin "$ECR_REGISTRY"
  "$BUILDER" build --platform linux/arm64 -f backend/Dockerfile -t "$IMAGE" .
  "$BUILDER" push "$IMAGE"
fi

if (( $(wc -c < deploy/remote/release.sh) > 4096 )) || grep -q '{{' deploy/remote/release.sh; then
  echo "deploy/remote/release.sh no cabe en un parámetro de SSM: pasa de 4096 bytes o usa llaves dobles." >&2
  exit 1
fi

log "Despliegue en ${INSTANCE_ID}"
awsp ssm put-parameter --name "${SSM_PREFIX}/deploy/release-script" --type String --value "file://deploy/remote/release.sh" --overwrite >/dev/null
awsp ssm put-parameter --name "${SSM_PREFIX}/deploy/image" --type String --value "$IMAGE" --overwrite >/dev/null

STATUS=""
for _ in $(seq 1 180); do
  STATUS="$(ssm_value deploy/status)"
  if [[ "$STATUS" == "ok ${IMAGE}" || "$STATUS" == "error ${IMAGE}" ]]; then break; fi
  sleep 5
done
ssm_value deploy/log
if [[ "$STATUS" != "ok ${IMAGE}" ]]; then
  echo "El despliegue no terminó bien: ${STATUS:-sin respuesta de la instancia}" >&2
  exit 1
fi
log "Backend desplegado: ${TAG}"
