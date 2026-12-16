#!/usr/bin/env bash
set -euo pipefail
for _ in $(seq 1 20); do
  dnf install -y docker && break
  sleep 15
done
systemctl enable --now docker
usermod -aG docker ec2-user
