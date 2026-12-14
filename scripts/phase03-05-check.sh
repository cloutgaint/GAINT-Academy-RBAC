#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/phase02-check.sh
if [[ -n "${VITE_API_URL:-}" ]]; then
  BUILD_ANDROID=1 bash scripts/phase03-05-native.sh
else
  echo "Native build skipped: set VITE_API_URL to a reachable test API origin to run it."
fi
