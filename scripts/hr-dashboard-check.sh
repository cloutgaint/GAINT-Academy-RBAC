#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
TMP=$(mktemp -d)
export HR_EVIDENCE="$(mktemp -d "$HOME/gaint-hr-evidence.XXXXXXXX")"
chmod 700 "$HR_EVIDENCE"
trap 'kill ${API_PID:-} ${WEB_PID:-} 2>/dev/null || true; cp "$TMP/"*.log "$HR_EVIDENCE/" 2>/dev/null || true; rm -rf "$TMP"; echo "Evidence: $HR_EVIDENCE"' EXIT
source .venv/bin/activate
unset ACADEMY_TEST_POSTGRES
export DATABASE_URL="sqlite:///$TMP/browser.db" ENABLE_DEMO_SEED=true SECRET_KEY="$(python -c 'import secrets;print(secrets.token_hex(32))')"
export HR_API_URL=http://127.0.0.1:8299 HR_WEB_URL=http://127.0.0.1:5279 CORS_ORIGINS=http://127.0.0.1:5279
python - <<'PY'
import socket
for port in (8299,5279):
    with socket.socket() as s:
        s.bind(("127.0.0.1",port))
PY
(cd backend && python -m pytest tests/test_hr_dashboard.py -v --tb=short) | tee "$HR_EVIDENCE/functional.log"
(cd backend && exec python -m uvicorn app.main:app --host 127.0.0.1 --port 8299) >"$TMP/api.log" 2>&1 & API_PID=$!
if [ -f "$HOME/.nvm/nvm.sh" ]; then source "$HOME/.nvm/nvm.sh"; nvm use 22; fi
cd "$ROOT/web"
npm ci
VITE_API_URL="$HR_API_URL" npm run build
./node_modules/.bin/vite preview --host 127.0.0.1 --port 5279 --strictPort >"$TMP/web.log" 2>&1 & WEB_PID=$!
for url in "$HR_API_URL/health" "$HR_WEB_URL"; do
 for i in $(seq 1 60); do curl -fsS "$url" >/dev/null && break; sleep 1; done
 curl -fsS "$url" >/dev/null
done
cd "$TMP"
npm install --no-save @playwright/test@1.56.1
npx playwright install chromium
cp "$ROOT/web/e2e/hr-dashboard.spec.cjs" .
npx playwright test hr-dashboard.spec.cjs --workers=1 --reporter=line --output="$HR_EVIDENCE/playwright" | tee "$HR_EVIDENCE/browser.log"
