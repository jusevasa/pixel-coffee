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

log "Despliegue en ${INSTANCE_ID}"
SCRIPT_B64="$(base64 < deploy/remote/release.sh | tr -d '\n')"
PARAMETERS="$(jq -cn --arg script "$SCRIPT_B64" --arg image "$IMAGE" \
  '{commands: ["echo \($script) | base64 -d > /tmp/pixel-coffee-release.sh", "bash /tmp/pixel-coffee-release.sh \($image)"], executionTimeout: ["900"]}')"
COMMAND_ID="$(awsp ssm send-command --instance-ids "$INSTANCE_ID" --document-name AWS-RunShellScript \
  --comment "pixel-coffee ${TAG}" --parameters "$PARAMETERS" --query Command.CommandId --output text)"

STATUS=InProgress
while [[ "$STATUS" == "Pending" || "$STATUS" == "InProgress" || "$STATUS" == "Delayed" ]]; do
  sleep 5
  STATUS="$(awsp ssm get-command-invocation --command-id "$COMMAND_ID" --instance-id "$INSTANCE_ID" --query Status --output text 2>/dev/null || echo Pending)"
done
awsp ssm get-command-invocation --command-id "$COMMAND_ID" --instance-id "$INSTANCE_ID" \
  --query '[StandardOutputContent,StandardErrorContent]' --output text
if [[ "$STATUS" != "Success" ]]; then
  echo "El despliegue terminó en ${STATUS}." >&2
  exit 1
fi
log "Backend desplegado: ${TAG}"
