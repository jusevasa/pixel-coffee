#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/config.sh
require_account

ORIGIN_DOMAIN="${ORIGIN_DOMAIN:-$(ssm_value ORIGIN_DOMAIN)}"
if [[ ! "$ORIGIN_DOMAIN" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]]; then
  echo "Pasa el dominio del origen: ORIGIN_DOMAIN=mi-subdominio.duckdns.org bash deploy/origin-tls.sh" >&2
  exit 1
fi

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
umask 077

INSTANCE_ID="$(ssm_value deploy/instance-id)"
DISTRIBUTION_ID="$(ssm_value deploy/distribution-id)"
if [[ -z "$INSTANCE_ID" || -z "$DISTRIBUTION_ID" ]]; then
  echo "Falta la infraestructura; corre primero deploy/infra.sh." >&2
  exit 1
fi
PUBLIC_IP="$(find_by_name addresses "${PROJECT}-api" 'Addresses[0].PublicIp')"
SG_ID="$(awsp ec2 describe-security-groups --filters "Name=group-name,Values=${PROJECT}-api" --query 'SecurityGroups[0].GroupId' --output text)"
PREFIX_LIST_ID="$(awsp ec2 describe-managed-prefix-lists --filters "Name=prefix-list-name,Values=${CLOUDFRONT_PREFIX_LIST}" --query 'PrefixLists[0].PrefixListId' --output text)"
DISTRIBUTION_DOMAIN="$(awsp cloudfront get-distribution --id "$DISTRIBUTION_ID" --query Distribution.DomainName --output text)"

world() {
  printf 'IpProtocol=tcp,FromPort=%s,ToPort=%s,IpRanges=[{CidrIp=0.0.0.0/0}]' "$1" "$1"
}
cloudfront_only() {
  printf 'IpProtocol=tcp,FromPort=%s,ToPort=%s,PrefixListIds=[{PrefixListId=%s}]' "$1" "$1" "$PREFIX_LIST_ID"
}
ingress() {
  local action="$1" permission="$2" tolerated="$3"
  if ! awsp ec2 "${action}-security-group-ingress" --group-id "$SG_ID" --ip-permissions "$permission" >/dev/null 2>"${WORK}/sg.err"; then
    if ! grep -q "$tolerated" "${WORK}/sg.err"; then
      cat "${WORK}/sg.err" >&2
      exit 1
    fi
  fi
}
allow() { ingress authorize "$1" InvalidPermission.Duplicate; }
deny() { ingress revoke "$1" InvalidPermission.NotFound; }

origin_healthy() {
  printf 'header = "X-Origin-Verify: %s"\n' "$(ssm_value ORIGIN_VERIFY_SECRET)" \
    | curl -fsS --max-time 10 -K - "https://${ORIGIN_DOMAIN}/api/v1/health" >/dev/null 2>&1
}

log "DNS de ${ORIGIN_DOMAIN}"
if [[ -n "${DUCKDNS_TOKEN:-}" && "$ORIGIN_DOMAIN" == *.duckdns.org ]]; then
  ANSWER="$(printf 'url = "https://www.duckdns.org/update?domains=%s&token=%s&ip=%s"\n' "${ORIGIN_DOMAIN%.duckdns.org}" "$DUCKDNS_TOKEN" "$PUBLIC_IP" | curl -fsS --max-time 20 -K -)"
  if [[ "$ANSWER" != "OK" ]]; then
    echo "DuckDNS no aceptó la actualización; revisa el subdominio y el token." >&2
    exit 1
  fi
  sleep 10
fi
RESOLVED="$(dig +short A "$ORIGIN_DOMAIN" | tail -n 1)"
if [[ "$RESOLVED" != "$PUBLIC_IP" ]]; then
  echo "${ORIGIN_DOMAIN} resuelve a '${RESOLVED:-nada}' y la API está en ${PUBLIC_IP}. Apunta el subdominio a esa IP y repite." >&2
  exit 1
fi
echo "  ${ORIGIN_DOMAIN} -> ${PUBLIC_IP}"
awsp ssm put-parameter --name "${SSM_PREFIX}/ORIGIN_DOMAIN" --type String --value "$ORIGIN_DOMAIN" --overwrite >/dev/null

log "Puertos para el certificado"
allow "$(world 80)"
CURRENT_POLICY="$(awsp cloudfront get-distribution-config --id "$DISTRIBUTION_ID" --query "DistributionConfig.Origins.Items[?Id=='api'] | [0].[DomainName,CustomOriginConfig.OriginProtocolPolicy]" --output text)"
if [[ "$CURRENT_POLICY" == "${ORIGIN_DOMAIN}"$'\t'"https-only" ]]; then
  echo "  CloudFront ya usa https://${ORIGIN_DOMAIN}"
else
  allow "$(world 443)"

  log "Proxy TLS en la instancia"
  if ! origin_healthy; then
    CURRENT_IMAGE="$(ssm_value deploy/image)"
    if [[ -z "$CURRENT_IMAGE" ]]; then
      echo "No hay imagen desplegada; corre primero deploy/release-backend.sh." >&2
      exit 1
    fi
    if [[ "$CURRENT_IMAGE" == *@* ]]; then
      TAG="$(awsp ecr describe-images --repository-name "$ECR_REPOSITORY" --image-ids "imageDigest=${CURRENT_IMAGE##*@}" --query 'imageDetails[0].imageTags[0]' --output text)"
      NEXT_IMAGE="${ECR_REGISTRY}/${ECR_REPOSITORY}:${TAG}"
    else
      DIGEST="$(awsp ecr describe-images --repository-name "$ECR_REPOSITORY" --image-ids "imageTag=${CURRENT_IMAGE##*:}" --query 'imageDetails[0].imageDigest' --output text)"
      NEXT_IMAGE="${ECR_REGISTRY}/${ECR_REPOSITORY}@${DIGEST}"
    fi
    if [[ "$NEXT_IMAGE" == *None ]]; then
      echo "No encuentro en ECR la imagen desplegada (${CURRENT_IMAGE})." >&2
      exit 1
    fi
    echo "  Redespliegue de la misma imagen como ${NEXT_IMAGE}"
    awsp ssm put-parameter --name "${SSM_PREFIX}/deploy/release-script" --type String --value "file://deploy/remote/release.sh" --overwrite >/dev/null
    awsp ssm put-parameter --name "${SSM_PREFIX}/deploy/image" --type String --value "$NEXT_IMAGE" --overwrite >/dev/null
    STATUS=""
    for _ in $(seq 1 120); do
      STATUS="$(ssm_value deploy/status)"
      if [[ "$STATUS" == "ok ${NEXT_IMAGE}" || "$STATUS" == "error ${NEXT_IMAGE}" ]]; then break; fi
      sleep 5
    done
    if [[ "$STATUS" != "ok ${NEXT_IMAGE}" ]]; then
      ssm_value deploy/log
      echo "El redespliegue no terminó bien: ${STATUS:-sin respuesta de la instancia}" >&2
      exit 1
    fi
  fi
  HEALTHY=""
  for _ in $(seq 1 36); do
    if origin_healthy; then HEALTHY=yes; break; fi
    sleep 5
  done
  if [[ -z "$HEALTHY" ]]; then
    echo "https://${ORIGIN_DOMAIN}/api/v1/health no respondió con un certificado válido. CloudFront sigue por el puerto 3000; nada se cortó." >&2
    exit 1
  fi
  echo "  https://${ORIGIN_DOMAIN} responde con certificado válido"

  log "CloudFront al origen cifrado"
  awsp cloudfront get-distribution-config --id "$DISTRIBUTION_ID" > "${WORK}/distribution.json"
  ETAG="$(jq -r .ETag "${WORK}/distribution.json")"
  jq --arg domain "$ORIGIN_DOMAIN" '.DistributionConfig
    | (.Origins.Items[] | select(.Id == "api")) |= (
        .DomainName = $domain
        | .CustomOriginConfig.OriginProtocolPolicy = "https-only"
        | .CustomOriginConfig.HTTPPort = 80
        | .CustomOriginConfig.HTTPSPort = 443
        | .CustomOriginConfig.OriginSslProtocols = {Quantity: 1, Items: ["TLSv1.2"]})' \
    "${WORK}/distribution.json" > "${WORK}/next.json"
  awsp cloudfront update-distribution --id "$DISTRIBUTION_ID" --if-match "$ETAG" --distribution-config "file://${WORK}/next.json" >/dev/null
  echo "  Esperando a que CloudFront propague el cambio (5 a 15 minutos)"
  awsp cloudfront wait distribution-deployed --id "$DISTRIBUTION_ID"
fi

log "Grupo de seguridad"
deny "$(cloudfront_only 3000)"
allow "$(cloudfront_only 443)"
deny "$(world 443)"
echo "  443 solo desde CloudFront, 80 abierto para renovar el certificado, 3000 cerrado"

log "Comprobación"
for _ in $(seq 1 12); do
  if curl -fsS --max-time 10 "https://${DISTRIBUTION_DOMAIN}/api/v1/health" >/dev/null 2>&1; then
    echo "  https://${DISTRIBUTION_DOMAIN}/api/v1/health responde por el origen cifrado"
    exit 0
  fi
  sleep 5
done
echo "La API no respondió por CloudFront después del cambio." >&2
exit 1
