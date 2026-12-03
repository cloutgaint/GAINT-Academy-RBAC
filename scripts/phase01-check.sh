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
node -e 'const [a,b]=process.versions.node.split(".").map(Number); if(a<22||(a===22&&b<13)) process.exit(1)'
python3 -m venv "$ROOT/.venv"
"$ROOT/.venv/bin/python" -m pip install -r backend/requirements.txt
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
(
 cd backend
 export ENABLE_DEMO_SEED=true
 export DATABASE_URL="sqlite:///$TMP/test.db"
 export SECRET_KEY="$("$ROOT/.venv/bin/python" -c 'import secrets; print(secrets.token_hex(32))')"
 "$ROOT/.venv/bin/python" -m pytest -q
)
(cd web && npm ci && npm run build)
(cd mobile && npm ci && npx expo install --check)
echo "Frontend build and backend tests passed; mobile dependency check passed."
echo "Android SDK/device verification remains separate."
adb devices -l || true
