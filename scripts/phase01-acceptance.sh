#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
export NVM_DIR="$HOME/.nvm"
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
  set +u
  source "$NVM_DIR/nvm.sh"
  nvm use 22
  set -u
fi
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
bash scripts/phase01-check.sh
bash scripts/phase01-security.sh
(cd mobile && npx expo export --platform android --output-dir "$TMP/android-bundle")
echo "Automated foundation checks passed."
echo "Native APK build, device login, SecureStore persistence and logout require separate runtime evidence."
echo "Phase 01 freeze is not granted by this script."
