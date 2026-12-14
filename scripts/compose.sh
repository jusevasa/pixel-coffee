#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if command -v podman >/dev/null 2>&1; then
  exec podman compose "$@"
fi
exec docker compose "$@"
