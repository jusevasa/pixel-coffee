#!/usr/bin/env bash
set -euo pipefail

export PROJECT=pixel-coffee
export AWS_ACCOUNT_ID=079569675608
export AWS_REGION=us-east-1
export AWS_PAGER=""
export SSM_PREFIX=/pixel-coffee
export FRONT_BUCKET="${PROJECT}-front-${AWS_ACCOUNT_ID}"
export MEDIA_BUCKET="${PROJECT}-media-${AWS_ACCOUNT_ID}"
export ECR_REPOSITORY="${PROJECT}-backend"
export ECR_REGISTRY="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
export CLOUDFRONT_PREFIX_LIST=com.amazonaws.global.cloudfront.origin-facing
export GITHUB_REPOSITORY_SLUG=jusevasa/pixel-coffee

awsp() {
  if [[ -z "${CI:-}" ]]; then
    aws --profile "${AWS_PROFILE_NAME:-pixel-coffee}" --region "$AWS_REGION" "$@"
  else
    aws --region "$AWS_REGION" "$@"
  fi
}

require_account() {
  local current
  current="$(awsp sts get-caller-identity --query Account --output text)"
  if [[ "$current" != "$AWS_ACCOUNT_ID" ]]; then
    echo "Cuenta de AWS equivocada: se esperaba ${AWS_ACCOUNT_ID} y llegó ${current}. No se hace nada." >&2
    exit 1
  fi
}

tag_spec() {
  printf 'ResourceType=%s,Tags=[{Key=Name,Value=%s},{Key=Project,Value=%s}]' "$1" "$2" "$PROJECT"
}

find_by_name() {
  local kind="$1" name="$2" query="$3"
  awsp ec2 "describe-${kind}" --filters "Name=tag:Name,Values=${name}" --query "$query" --output text
}

ssm_value() {
  awsp ssm get-parameter --name "${SSM_PREFIX}/$1" --with-decryption --query Parameter.Value --output text 2>/dev/null || true
}

log() {
  printf '\n== %s\n' "$*"
}
