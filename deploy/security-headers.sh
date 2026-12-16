#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/config.sh
require_account

POLICY_NAME="${PROJECT}-front"
DISTRIBUTION_ID="$(ssm_value deploy/distribution-id)"
GATEWAY_URL="$(ssm_value ACQUIRER_API_URL)"
if [[ -z "$DISTRIBUTION_ID" || ! "$GATEWAY_URL" =~ ^https://[^/]+ ]]; then
  echo "Faltan la distribución o ACQUIRER_API_URL en SSM; corre primero deploy/secrets.sh y deploy/infra.sh." >&2
  exit 1
fi
GATEWAY_ORIGIN="${BASH_REMATCH[0]}"
CSP="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' ${GATEWAY_ORIGIN}; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

jq -n --arg name "$POLICY_NAME" --arg csp "$CSP" '{
  Name: $name,
  Comment: "Cabeceras de seguridad del front y de las obras",
  SecurityHeadersConfig: {
    ContentSecurityPolicy: {Override: true, ContentSecurityPolicy: $csp},
    StrictTransportSecurity: {Override: true, AccessControlMaxAgeSec: 31536000, IncludeSubdomains: false, Preload: false},
    ContentTypeOptions: {Override: true},
    FrameOptions: {Override: true, FrameOption: "DENY"},
    ReferrerPolicy: {Override: true, ReferrerPolicy: "strict-origin-when-cross-origin"}
  },
  CustomHeadersConfig: {Quantity: 1, Items: [
    {Header: "Permissions-Policy", Value: "camera=(), microphone=(), geolocation=(), payment=()", Override: true}
  ]}
}' > "${WORK}/policy.json"

log "Política de cabeceras ${POLICY_NAME}"
POLICY_ID="$(awsp cloudfront list-response-headers-policies --type custom --query "ResponseHeadersPolicyList.Items[?ResponseHeadersPolicy.ResponseHeadersPolicyConfig.Name=='${POLICY_NAME}'].ResponseHeadersPolicy.Id | [0]" --output text)"
if [[ "$POLICY_ID" == "None" ]]; then
  POLICY_ID="$(awsp cloudfront create-response-headers-policy --response-headers-policy-config "file://${WORK}/policy.json" --query ResponseHeadersPolicy.Id --output text)"
else
  ETAG="$(awsp cloudfront get-response-headers-policy --id "$POLICY_ID" --query ETag --output text)"
  awsp cloudfront update-response-headers-policy --id "$POLICY_ID" --if-match "$ETAG" --response-headers-policy-config "file://${WORK}/policy.json" >/dev/null
fi
echo "  ${POLICY_ID}"

log "Distribución ${DISTRIBUTION_ID}"
umask 077
awsp cloudfront get-distribution-config --id "$DISTRIBUTION_ID" > "${WORK}/distribution.json"
ETAG="$(jq -r .ETag "${WORK}/distribution.json")"
jq --arg policy "$POLICY_ID" '.DistributionConfig
  | .DefaultCacheBehavior.ResponseHeadersPolicyId = $policy
  | (.CacheBehaviors.Items[] | select(.TargetOriginId != "api")).ResponseHeadersPolicyId = $policy' \
  "${WORK}/distribution.json" > "${WORK}/next.json"
if jq -e --slurpfile next "${WORK}/next.json" '.DistributionConfig == $next[0]' "${WORK}/distribution.json" >/dev/null; then
  echo "  El front y las obras ya usan la política"
else
  awsp cloudfront update-distribution --id "$DISTRIBUTION_ID" --if-match "$ETAG" --distribution-config "file://${WORK}/next.json" >/dev/null
  echo "  Esperando a que CloudFront propague el cambio (5 a 15 minutos)"
  awsp cloudfront wait distribution-deployed --id "$DISTRIBUTION_ID"
fi
log "Listo: el front y las obras responden con Content-Security-Policy; /api/* conserva las cabeceras de la API"
