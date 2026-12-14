#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${VITE_API_URL:?Set a trusted HTTPS local test API origin}"
[[ "$VITE_API_URL" == https://* ]] || { echo "HTTPS test API required"; exit 1; }
bash scripts/phase02-check.sh
bash scripts/android-device-check.sh
echo "Automated build and device launch gates passed."
echo "Manually verify login, restart persistence, logout, GPS permissions, camera, QR and notification permission."
echo "Architecture freeze requires recorded manual acceptance; this script does not grant it."
