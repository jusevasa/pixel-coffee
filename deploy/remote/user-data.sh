#!/usr/bin/env bash
set -euo pipefail
for _ in $(seq 1 20); do
  dnf install -y docker && break
  sleep 15
done
systemctl enable --now docker
usermod -aG docker ec2-user
mkdir -p /var/lib/pixel-coffee

cat > /usr/local/bin/pixel-coffee-agent <<'AGENT'
set -uo pipefail
REGION=us-east-1
STATE=/var/lib/pixel-coffee
param() {
  aws ssm get-parameter --region "$REGION" --name "/pixel-coffee/deploy/$1" --query Parameter.Value --output text 2>/dev/null || true
}
report() {
  aws ssm put-parameter --region "$REGION" --name "/pixel-coffee/deploy/$1" --type String --value "$2" --overwrite >/dev/null
}
desired="$(param image)"
if [[ -z "$desired" || "$desired" == "None" ]]; then exit 0; fi
if [[ "$desired" == "$(cat "$STATE/current" 2>/dev/null)" || "$desired" == "$(cat "$STATE/failed" 2>/dev/null)" ]]; then exit 0; fi
param release-script > "$STATE/release.sh"
report status "deploying ${desired}"
if bash "$STATE/release.sh" "$desired" > "$STATE/release.log" 2>&1; then
  echo "$desired" > "$STATE/current"
  rm -f "$STATE/failed"
  result="ok ${desired}"
else
  echo "$desired" > "$STATE/failed"
  result="error ${desired}"
fi
report log "$(tail -c 3500 "$STATE/release.log")"
report status "$result"
AGENT
chmod 755 /usr/local/bin/pixel-coffee-agent

cat > /etc/systemd/system/pixel-coffee-agent.service <<'UNIT'
[Unit]
Description=Pixel Coffee deploy agent
After=docker.service
Requires=docker.service

[Service]
Type=oneshot
ExecStart=/bin/bash /usr/local/bin/pixel-coffee-agent
UNIT

cat > /etc/systemd/system/pixel-coffee-agent.timer <<'UNIT'
[Unit]
Description=Pixel Coffee deploy agent cada 15 segundos

[Timer]
OnBootSec=30s
OnUnitActiveSec=15s
AccuracySec=1s

[Install]
WantedBy=timers.target
UNIT

systemctl daemon-reload
systemctl enable --now pixel-coffee-agent.timer
