#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/config.sh
require_account

ROLE_NAME="${PROJECT}-github-deploy"
PROVIDER_URL=token.actions.githubusercontent.com
PROVIDER_ARN="arn:aws:iam::${AWS_ACCOUNT_ID}:oidc-provider/${PROVIDER_URL}"
DISTRIBUTION_ID="$(ssm_value deploy/distribution-id)"
PARAMETER_ARN="arn:aws:ssm:${AWS_REGION}:${AWS_ACCOUNT_ID}:parameter${SSM_PREFIX}/deploy"

log "Proveedor OIDC de GitHub"
if ! awsp iam get-open-id-connect-provider --open-id-connect-provider-arn "$PROVIDER_ARN" >/dev/null 2>&1; then
  awsp iam create-open-id-connect-provider --url "https://${PROVIDER_URL}" --client-id-list sts.amazonaws.com \
    --tags "Key=Project,Value=${PROJECT}" >/dev/null
fi
echo "  ${PROVIDER_ARN}"

log "Rol ${ROLE_NAME}"
SUB_PREFIX="$(gh api "repos/${GITHUB_REPOSITORY_SLUG}/actions/oidc/customization/sub" --jq '.sub_claim_prefix // empty' 2>/dev/null || true)"
SUB_PREFIX="${SUB_PREFIX:-repo:${GITHUB_REPOSITORY_SLUG}}"
TRUST="$(jq -cn --arg provider "$PROVIDER_ARN" --arg sub "${SUB_PREFIX}:ref:refs/heads/main" '{
  Version: "2012-10-17",
  Statement: [{
    Effect: "Allow",
    Principal: {Federated: $provider},
    Action: "sts:AssumeRoleWithWebIdentity",
    Condition: {
      StringEquals: {"token.actions.githubusercontent.com:aud": "sts.amazonaws.com", "token.actions.githubusercontent.com:sub": $sub}
    }
  }]
}')"
if awsp iam get-role --role-name "$ROLE_NAME" >/dev/null 2>&1; then
  awsp iam update-assume-role-policy --role-name "$ROLE_NAME" --policy-document "$TRUST"
else
  awsp iam create-role --role-name "$ROLE_NAME" --assume-role-policy-document "$TRUST" \
    --max-session-duration 3600 --tags "Key=Project,Value=${PROJECT}" >/dev/null
fi

PERMISSIONS="$(jq -cn \
  --arg repo "arn:aws:ecr:${AWS_REGION}:${AWS_ACCOUNT_ID}:repository/${ECR_REPOSITORY}" \
  --arg params "$PARAMETER_ARN" \
  --arg front "arn:aws:s3:::${FRONT_BUCKET}" \
  --arg media "arn:aws:s3:::${MEDIA_BUCKET}" \
  --arg distribution "arn:aws:cloudfront::${AWS_ACCOUNT_ID}:distribution/${DISTRIBUTION_ID}" '{
  Version: "2012-10-17",
  Statement: [
    {Effect: "Allow", Action: "ecr:GetAuthorizationToken", Resource: "*"},
    {Effect: "Allow", Action: ["ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer", "ecr:InitiateLayerUpload", "ecr:UploadLayerPart", "ecr:CompleteLayerUpload", "ecr:PutImage"], Resource: $repo},
    {Effect: "Allow", Action: "ssm:PutParameter", Resource: [($params + "/image"), ($params + "/release-script")]},
    {Effect: "Allow", Action: "ssm:GetParameter", Resource: [($params + "/status"), ($params + "/log"), ($params + "/instance-id"), ($params + "/distribution-id")]},
    {Effect: "Allow", Action: "s3:ListBucket", Resource: [$front, $media]},
    {Effect: "Allow", Action: ["s3:PutObject", "s3:DeleteObject"], Resource: [($front + "/*"), ($media + "/*")]},
    {Effect: "Allow", Action: ["cloudfront:CreateInvalidation", "cloudfront:GetDistribution"], Resource: $distribution}
  ]
}')"
awsp iam put-role-policy --role-name "$ROLE_NAME" --policy-name desplegar --policy-document "$PERMISSIONS"
ROLE_ARN="$(awsp iam get-role --role-name "$ROLE_NAME" --query Role.Arn --output text)"
echo "  ${ROLE_ARN}"
