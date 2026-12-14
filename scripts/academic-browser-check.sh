#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
TMP=$(mktemp -d)
export ACADEMY_EVIDENCE="$(mktemp -d "$HOME/gaint-academic-evidence.XXXXXXXX")"
chmod 700 "$ACADEMY_EVIDENCE"
echo "Evidence directory: $ACADEMY_EVIDENCE"
trap 'kill ${API_PID:-} ${WEB_PID:-} 2>/dev/null || true; cp "$TMP/"*.log "$ACADEMY_EVIDENCE/" 2>/dev/null || true; rm -rf "$TMP"' EXIT
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
export DATABASE_URL="sqlite:///$TMP/browser.db" ENABLE_DEMO_SEED=true SECRET_KEY="$(python -c 'import secrets;print(secrets.token_hex(32))')"
export CORS_ORIGINS=http://127.0.0.1:5179
(cd backend && exec python -m uvicorn app.main:app --host 127.0.0.1 --port 8199) >"$TMP/api.log" 2>&1 & API_PID=$!
if [ -f "$HOME/.nvm/nvm.sh" ]; then source "$HOME/.nvm/nvm.sh"; nvm use 22; fi
cd "$ROOT/web"
npm ci
VITE_API_URL=http://127.0.0.1:8199 npm run build
npm exec -- vite preview --host 127.0.0.1 --port 5179 --strictPort >"$TMP/web.log" 2>&1 & WEB_PID=$!
for url in http://127.0.0.1:8199/health http://127.0.0.1:5179; do
 for i in $(seq 1 60); do curl -fsS "$url" >/dev/null && break; sleep 1; done
 curl -fsS "$url" >/dev/null
done
cd "$TMP"
npm install --no-save @playwright/test@1.56.1
npx playwright install chromium
cp "$ROOT/web/e2e/academic.spec.cjs" .
npx playwright test academic.spec.cjs --workers=1 --reporter=line --output="$ACADEMY_EVIDENCE/playwright"
python "$ROOT/scripts/verify-report-pdf.py" "$ACADEMY_EVIDENCE/report-card.pdf"
echo "Review PDF and PNG in $ACADEMY_EVIDENCE"
