#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/config.sh
require_account

VPC_CIDR=10.20.0.0/16
AMI_PARAMETER=/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64
INSTANCE_TYPE=t4g.micro
DB_INSTANCE_ID="${PROJECT}-db"
DB_CLASS=db.t4g.micro
DB_ENGINE_VERSION=17.12
EC2_ROLE="${PROJECT}-ec2"
CACHING_DISABLED=4135ea2d-6df8-44a3-9df3-4b5a84be39ad
CACHING_OPTIMIZED=658327ea-f89d-4fab-a63d-7e88639e58f6
ALL_VIEWER_EXCEPT_HOST=b689b0a8-53d0-40ab-baf2-68738e2966ac
SECURITY_HEADERS=67f7725c-6f97-4210-82d7-5512b31e9d03

for name in DB_MIGRATION_PASSWORD ORIGIN_VERIFY_SECRET; do
  if [[ -z "$(ssm_value "$name")" ]]; then
    echo "Falta ${SSM_PREFIX}/${name}: corre primero deploy/secrets.sh" >&2
    exit 1
  fi
done

log "Red"
VPC_ID="$(find_by_name vpcs "${PROJECT}-vpc" 'Vpcs[0].VpcId')"
if [[ "$VPC_ID" == "None" ]]; then
  VPC_ID="$(awsp ec2 create-vpc --cidr-block "$VPC_CIDR" --tag-specifications "$(tag_spec vpc "${PROJECT}-vpc")" --query Vpc.VpcId --output text)"
  awsp ec2 wait vpc-available --vpc-ids "$VPC_ID"
  awsp ec2 modify-vpc-attribute --vpc-id "$VPC_ID" --enable-dns-hostnames '{"Value":true}'
fi
echo "  VPC ${VPC_ID}"

IGW_ID="$(find_by_name internet-gateways "${PROJECT}-igw" 'InternetGateways[0].InternetGatewayId')"
if [[ "$IGW_ID" == "None" ]]; then
  IGW_ID="$(awsp ec2 create-internet-gateway --tag-specifications "$(tag_spec internet-gateway "${PROJECT}-igw")" --query InternetGateway.InternetGatewayId --output text)"
  awsp ec2 attach-internet-gateway --internet-gateway-id "$IGW_ID" --vpc-id "$VPC_ID"
fi
echo "  Internet gateway ${IGW_ID}"

subnet() {
  local name="$1" cidr="$2" zone="$3" id
  id="$(find_by_name subnets "$name" 'Subnets[0].SubnetId')"
  if [[ "$id" == "None" ]]; then
    id="$(awsp ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block "$cidr" --availability-zone "$zone" --tag-specifications "$(tag_spec subnet "$name")" --query Subnet.SubnetId --output text)"
  fi
  echo "$id"
}
PUBLIC_A="$(subnet "${PROJECT}-public-a" 10.20.1.0/24 "${AWS_REGION}a")"
PUBLIC_B="$(subnet "${PROJECT}-public-b" 10.20.2.0/24 "${AWS_REGION}b")"
PRIVATE_A="$(subnet "${PROJECT}-private-a" 10.20.11.0/24 "${AWS_REGION}a")"
PRIVATE_B="$(subnet "${PROJECT}-private-b" 10.20.12.0/24 "${AWS_REGION}b")"
for public_subnet in "$PUBLIC_A" "$PUBLIC_B"; do
  awsp ec2 modify-subnet-attribute --subnet-id "$public_subnet" --map-public-ip-on-launch
done
echo "  Subredes públicas ${PUBLIC_A} ${PUBLIC_B}, privadas ${PRIVATE_A} ${PRIVATE_B}"

ROUTE_TABLE="$(find_by_name route-tables "${PROJECT}-public" 'RouteTables[0].RouteTableId')"
if [[ "$ROUTE_TABLE" == "None" ]]; then
  ROUTE_TABLE="$(awsp ec2 create-route-table --vpc-id "$VPC_ID" --tag-specifications "$(tag_spec route-table "${PROJECT}-public")" --query RouteTable.RouteTableId --output text)"
  awsp ec2 create-route --route-table-id "$ROUTE_TABLE" --destination-cidr-block 0.0.0.0/0 --gateway-id "$IGW_ID" >/dev/null
  awsp ec2 associate-route-table --route-table-id "$ROUTE_TABLE" --subnet-id "$PUBLIC_A" >/dev/null
  awsp ec2 associate-route-table --route-table-id "$ROUTE_TABLE" --subnet-id "$PUBLIC_B" >/dev/null
fi
echo "  Tabla de rutas pública ${ROUTE_TABLE}"

log "Grupos de seguridad"
security_group() {
  local name="$1" description="$2" id
  id="$(awsp ec2 describe-security-groups --filters "Name=vpc-id,Values=${VPC_ID}" "Name=group-name,Values=${name}" --query 'SecurityGroups[0].GroupId' --output text)"
  if [[ "$id" == "None" ]]; then
    id="$(awsp ec2 create-security-group --vpc-id "$VPC_ID" --group-name "$name" --description "$description" --tag-specifications "$(tag_spec security-group "$name")" --query GroupId --output text)"
    echo "$id new"
  else
    echo "$id"
  fi
}
read -r EC2_SG EC2_SG_NEW <<<"$(security_group "${PROJECT}-api" "API de Pixel Coffee, solo desde CloudFront")"
if [[ "${EC2_SG_NEW:-}" == "new" ]]; then
  PREFIX_LIST_ID="$(awsp ec2 describe-managed-prefix-lists --filters "Name=prefix-list-name,Values=${CLOUDFRONT_PREFIX_LIST}" --query 'PrefixLists[0].PrefixListId' --output text)"
  awsp ec2 authorize-security-group-ingress --group-id "$EC2_SG" --ip-permissions "IpProtocol=tcp,FromPort=3000,ToPort=3000,PrefixListIds=[{PrefixListId=${PREFIX_LIST_ID},Description=CloudFront}]" >/dev/null
fi
read -r DB_SG DB_SG_NEW <<<"$(security_group "${PROJECT}-db" "Postgres de Pixel Coffee, solo desde la API")"
if [[ "${DB_SG_NEW:-}" == "new" ]]; then
  awsp ec2 authorize-security-group-ingress --group-id "$DB_SG" --ip-permissions "IpProtocol=tcp,FromPort=5432,ToPort=5432,UserIdGroupPairs=[{GroupId=${EC2_SG},Description=API}]" >/dev/null
fi
echo "  API ${EC2_SG}, base de datos ${DB_SG}"

log "Base de datos"
if ! awsp rds describe-db-subnet-groups --db-subnet-group-name "${PROJECT}-db" >/dev/null 2>&1; then
  awsp rds create-db-subnet-group --db-subnet-group-name "${PROJECT}-db" --db-subnet-group-description "Subredes privadas de Pixel Coffee" --subnet-ids "$PRIVATE_A" "$PRIVATE_B" --tags "Key=Project,Value=${PROJECT}" >/dev/null
fi
if ! awsp rds describe-db-instances --db-instance-identifier "$DB_INSTANCE_ID" >/dev/null 2>&1; then
  awsp rds create-db-instance \
    --db-instance-identifier "$DB_INSTANCE_ID" \
    --engine postgres \
    --engine-version "$DB_ENGINE_VERSION" \
    --db-instance-class "$DB_CLASS" \
    --allocated-storage 20 \
    --storage-type gp2 \
    --storage-encrypted \
    --master-username pixel \
    --master-user-password "$(ssm_value DB_MIGRATION_PASSWORD)" \
    --db-name pixel_coffee \
    --db-subnet-group-name "${PROJECT}-db" \
    --vpc-security-group-ids "$DB_SG" \
    --no-publicly-accessible \
    --no-multi-az \
    --backup-retention-period 1 \
    --tags "Key=Project,Value=${PROJECT}" >/dev/null
  echo "  Creando ${DB_INSTANCE_ID} (tarda unos minutos)"
fi

log "Registro de imágenes"
if ! awsp ecr describe-repositories --repository-names "$ECR_REPOSITORY" >/dev/null 2>&1; then
  awsp ecr create-repository --repository-name "$ECR_REPOSITORY" --image-scanning-configuration scanOnPush=true --tags "Key=Project,Value=${PROJECT}" >/dev/null
  awsp ecr put-lifecycle-policy --repository-name "$ECR_REPOSITORY" --lifecycle-policy-text '{"rules":[{"rulePriority":1,"description":"Solo las ultimas 5","selection":{"tagStatus":"any","countType":"imageCountMoreThan","countNumber":5},"action":{"type":"expire"}}]}' >/dev/null
fi
echo "  ${ECR_REGISTRY}/${ECR_REPOSITORY}"

log "Buckets"
for bucket in "$FRONT_BUCKET" "$MEDIA_BUCKET"; do
  if ! awsp s3api head-bucket --bucket "$bucket" >/dev/null 2>&1; then
    awsp s3api create-bucket --bucket "$bucket" >/dev/null
    awsp s3api put-public-access-block --bucket "$bucket" --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
    awsp s3api put-bucket-ownership-controls --bucket "$bucket" --ownership-controls 'Rules=[{ObjectOwnership=BucketOwnerEnforced}]'
    awsp s3api put-bucket-tagging --bucket "$bucket" --tagging "TagSet=[{Key=Project,Value=${PROJECT}}]"
  fi
  echo "  ${bucket}"
done

log "Rol de la EC2"
if ! awsp iam get-role --role-name "$EC2_ROLE" >/dev/null 2>&1; then
  awsp iam create-role --role-name "$EC2_ROLE" --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}' --tags "Key=Project,Value=${PROJECT}" >/dev/null
  awsp iam attach-role-policy --role-name "$EC2_ROLE" --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore
  awsp iam attach-role-policy --role-name "$EC2_ROLE" --policy-arn arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly
  awsp iam create-instance-profile --instance-profile-name "$EC2_ROLE" >/dev/null
  awsp iam add-role-to-instance-profile --instance-profile-name "$EC2_ROLE" --role-name "$EC2_ROLE"
  sleep 15
fi
awsp iam put-role-policy --role-name "$EC2_ROLE" --policy-name leer-parametros --policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":[\"ssm:GetParametersByPath\",\"ssm:GetParameter\"],\"Resource\":[\"arn:aws:ssm:${AWS_REGION}:${AWS_ACCOUNT_ID}:parameter${SSM_PREFIX}\",\"arn:aws:ssm:${AWS_REGION}:${AWS_ACCOUNT_ID}:parameter${SSM_PREFIX}/*\"]},{\"Effect\":\"Allow\",\"Action\":\"ssm:PutParameter\",\"Resource\":[\"arn:aws:ssm:${AWS_REGION}:${AWS_ACCOUNT_ID}:parameter${SSM_PREFIX}/deploy/status\",\"arn:aws:ssm:${AWS_REGION}:${AWS_ACCOUNT_ID}:parameter${SSM_PREFIX}/deploy/log\"]}]}"
echo "  ${EC2_ROLE}"

log "Servidor de la API"
INSTANCE_ID="$(awsp ec2 describe-instances --filters "Name=tag:Name,Values=${PROJECT}-api" "Name=instance-state-name,Values=pending,running,stopping,stopped" --query 'Reservations[0].Instances[0].InstanceId' --output text)"
if [[ "$INSTANCE_ID" == "None" ]]; then
  AMI_ID="$(awsp ssm get-parameter --name "$AMI_PARAMETER" --query Parameter.Value --output text)"
  INSTANCE_ID="$(awsp ec2 run-instances \
    --image-id "$AMI_ID" \
    --instance-type "$INSTANCE_TYPE" \
    --subnet-id "$PUBLIC_A" \
    --security-group-ids "$EC2_SG" \
    --iam-instance-profile "Name=${EC2_ROLE}" \
    --metadata-options HttpTokens=required,HttpEndpoint=enabled \
    --block-device-mappings 'DeviceName=/dev/xvda,Ebs={VolumeSize=20,VolumeType=gp3,Encrypted=true,DeleteOnTermination=true}' \
    --user-data file://deploy/remote/user-data.sh \
    --tag-specifications "$(tag_spec instance "${PROJECT}-api")" "$(tag_spec volume "${PROJECT}-api")" \
    --query 'Instances[0].InstanceId' --output text)"
  awsp ec2 wait instance-running --instance-ids "$INSTANCE_ID"
fi
ALLOCATION_ID="$(find_by_name addresses "${PROJECT}-api" 'Addresses[0].AllocationId')"
if [[ "$ALLOCATION_ID" == "None" ]]; then
  ALLOCATION_ID="$(awsp ec2 allocate-address --domain vpc --tag-specifications "$(tag_spec elastic-ip "${PROJECT}-api")" --query AllocationId --output text)"
fi
awsp ec2 associate-address --allocation-id "$ALLOCATION_ID" --instance-id "$INSTANCE_ID" --allow-reassociation >/dev/null
API_DNS="$(awsp ec2 describe-instances --instance-ids "$INSTANCE_ID" --query 'Reservations[0].Instances[0].PublicDnsName' --output text)"
echo "  ${INSTANCE_ID} en ${API_DNS}"

log "Esperando la base de datos"
awsp rds wait db-instance-available --db-instance-identifier "$DB_INSTANCE_ID"
DB_HOST="$(awsp rds describe-db-instances --db-instance-identifier "$DB_INSTANCE_ID" --query 'DBInstances[0].Endpoint.Address' --output text)"
awsp ssm put-parameter --name "${SSM_PREFIX}/DB_HOST" --type String --value "$DB_HOST" --overwrite >/dev/null
echo "  ${DB_HOST}"

log "CloudFront"
OAC_ID="$(awsp cloudfront list-origin-access-controls --query "OriginAccessControlList.Items[?Name=='${PROJECT}'].Id | [0]" --output text)"
if [[ "$OAC_ID" == "None" ]]; then
  OAC_ID="$(awsp cloudfront create-origin-access-control --origin-access-control-config "Name=${PROJECT},SigningProtocol=sigv4,SigningBehavior=always,OriginAccessControlOriginType=s3" --query OriginAccessControl.Id --output text)"
fi

FUNCTION_NAME="${PROJECT}-spa"
if ! awsp cloudfront describe-function --name "$FUNCTION_NAME" >/dev/null 2>&1; then
  awsp cloudfront create-function --name "$FUNCTION_NAME" --function-config "Comment=SPA fallback,Runtime=cloudfront-js-2.0" --function-code fileb://deploy/spa-rewrite.js >/dev/null
  ETAG="$(awsp cloudfront describe-function --name "$FUNCTION_NAME" --query ETag --output text)"
  awsp cloudfront publish-function --name "$FUNCTION_NAME" --if-match "$ETAG" >/dev/null
fi
FUNCTION_ARN="$(awsp cloudfront describe-function --name "$FUNCTION_NAME" --stage LIVE --query FunctionSummary.FunctionMetadata.FunctionARN --output text)"

DISTRIBUTION_ID="$(awsp cloudfront list-distributions --query "DistributionList.Items[?Comment=='${PROJECT}'].Id | [0]" --output text)"
if [[ "$DISTRIBUTION_ID" == "None" ]]; then
  CONFIG="$(jq -n \
    --arg ref "${PROJECT}-$(date +%s)" \
    --arg comment "$PROJECT" \
    --arg front "${FRONT_BUCKET}.s3.${AWS_REGION}.amazonaws.com" \
    --arg media "${MEDIA_BUCKET}.s3.${AWS_REGION}.amazonaws.com" \
    --arg api "$API_DNS" \
    --arg oac "$OAC_ID" \
    --arg secret "$(ssm_value ORIGIN_VERIFY_SECRET)" \
    --arg fn "$FUNCTION_ARN" \
    --arg disabled "$CACHING_DISABLED" \
    --arg optimized "$CACHING_OPTIMIZED" \
    --arg allViewer "$ALL_VIEWER_EXCEPT_HOST" \
    --arg headers "$SECURITY_HEADERS" \
    '{
      CallerReference: $ref,
      Comment: $comment,
      Enabled: true,
      HttpVersion: "http2and3",
      PriceClass: "PriceClass_All",
      DefaultRootObject: "index.html",
      Origins: {Quantity: 3, Items: [
        {Id: "front", DomainName: $front, OriginAccessControlId: $oac, S3OriginConfig: {OriginAccessIdentity: ""}},
        {Id: "media", DomainName: $media, OriginAccessControlId: $oac, S3OriginConfig: {OriginAccessIdentity: ""}},
        {Id: "api", DomainName: $api,
          CustomHeaders: {Quantity: 1, Items: [{HeaderName: "X-Origin-Verify", HeaderValue: $secret}]},
          CustomOriginConfig: {HTTPPort: 3000, HTTPSPort: 443, OriginProtocolPolicy: "http-only", OriginReadTimeout: 30, OriginKeepaliveTimeout: 5, OriginSslProtocols: {Quantity: 1, Items: ["TLSv1.2"]}}}
      ]},
      DefaultCacheBehavior: {
        TargetOriginId: "front",
        ViewerProtocolPolicy: "redirect-to-https",
        Compress: true,
        CachePolicyId: $optimized,
        ResponseHeadersPolicyId: $headers,
        AllowedMethods: {Quantity: 2, Items: ["GET", "HEAD"], CachedMethods: {Quantity: 2, Items: ["GET", "HEAD"]}},
        FunctionAssociations: {Quantity: 1, Items: [{EventType: "viewer-request", FunctionARN: $fn}]}
      },
      CacheBehaviors: {Quantity: 2, Items: [
        {PathPattern: "/api/*", TargetOriginId: "api", ViewerProtocolPolicy: "https-only", Compress: true,
          CachePolicyId: $disabled, OriginRequestPolicyId: $allViewer, ResponseHeadersPolicyId: $headers,
          AllowedMethods: {Quantity: 7, Items: ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"], CachedMethods: {Quantity: 2, Items: ["GET", "HEAD"]}}},
        {PathPattern: "/media/*", TargetOriginId: "media", ViewerProtocolPolicy: "redirect-to-https", Compress: true,
          CachePolicyId: $optimized, ResponseHeadersPolicyId: $headers,
          AllowedMethods: {Quantity: 2, Items: ["GET", "HEAD"], CachedMethods: {Quantity: 2, Items: ["GET", "HEAD"]}}}
      ]}
    }')"
  DISTRIBUTION_ID="$(awsp cloudfront create-distribution --distribution-config "$CONFIG" --query Distribution.Id --output text)"
fi
DISTRIBUTION_ARN="arn:aws:cloudfront::${AWS_ACCOUNT_ID}:distribution/${DISTRIBUTION_ID}"
DISTRIBUTION_DOMAIN="$(awsp cloudfront get-distribution --id "$DISTRIBUTION_ID" --query Distribution.DomainName --output text)"
for bucket in "$FRONT_BUCKET" "$MEDIA_BUCKET"; do
  awsp s3api put-bucket-policy --bucket "$bucket" --policy "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Principal\":{\"Service\":\"cloudfront.amazonaws.com\"},\"Action\":\"s3:GetObject\",\"Resource\":\"arn:aws:s3:::${bucket}/*\",\"Condition\":{\"StringEquals\":{\"AWS:SourceArn\":\"${DISTRIBUTION_ARN}\"}}}]}"
done
awsp ssm put-parameter --name "${SSM_PREFIX}/deploy/distribution-id" --type String --value "$DISTRIBUTION_ID" --overwrite >/dev/null
awsp ssm put-parameter --name "${SSM_PREFIX}/deploy/instance-id" --type String --value "$INSTANCE_ID" --overwrite >/dev/null
echo "  ${DISTRIBUTION_ID} en https://${DISTRIBUTION_DOMAIN}"

log "Listo"
echo "Sigue con deploy/release-backend.sh y deploy/release-front.sh."
echo "Después, para cifrar el tramo de CloudFront a la EC2: ORIGIN_DOMAIN=<subdominio> bash deploy/origin-tls.sh"
