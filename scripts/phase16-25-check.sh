#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/phase01-acceptance.sh
bash scripts/phase02-check.sh
if [[ "${BUILD_ANDROID:-0}" == 1 ]]; then
  : "${VITE_API_URL:?Set reachable HTTPS test API origin}"
  bash scripts/phase03-05-native.sh
else
  echo "Android build NOT run; set BUILD_ANDROID=1 and VITE_API_URL."
fi
echo "Automated checks are not release acceptance."
