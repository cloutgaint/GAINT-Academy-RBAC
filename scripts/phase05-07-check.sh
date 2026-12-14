#!/usr/bin/env bash
# Phase 05-07 acceptance: backend RBAC/tenancy suites, web unit tests, build, and
# the browser screen-size + accessibility matrix against an isolated database.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
TMP=$(mktemp -d)
export ACADEMY_EVIDENCE="$(mktemp -d "$HOME/gaint-phase05-evidence.XXXXXXXX")"
chmod 700 "$ACADEMY_EVIDENCE"; mkdir -p "$ACADEMY_EVIDENCE/screens"
echo "Evidence directory: $ACADEMY_EVIDENCE"
trap 'kill ${API_PID:-} ${WEB_PID:-} 2>/dev/null || true; cp "$TMP/"*.log "$ACADEMY_EVIDENCE/" 2>/dev/null || true; rm -rf "$TMP"' EXIT
source .venv/bin/activate
(cd backend && python -m pytest -q tests/test_rbac_security.py tests/test_phase06_07.py tests/test_auth.py)
export DATABASE_URL="sqlite:///$TMP/browser.db" ENABLE_DEMO_SEED=true SECRET_KEY="$(python -c 'import secrets;print(secrets.token_hex(32))')"
export CORS_ORIGINS=http://127.0.0.1:5179
(cd backend && exec python -m uvicorn app.main:app --host 127.0.0.1 --port 8199) >"$TMP/api.log" 2>&1 & API_PID=$!
if [ -f "$HOME/.nvm/nvm.sh" ]; then source "$HOME/.nvm/nvm.sh"; nvm use 22 >/dev/null; fi
cd "$ROOT/web"
node --test tests/*.test.js
VITE_API_URL=http://127.0.0.1:8199 npx vite build
npx vite preview --host 127.0.0.1 --port 5179 --strictPort >"$TMP/web.log" 2>&1 & WEB_PID=$!
for url in http://127.0.0.1:8199/health http://127.0.0.1:5179; do
 for i in $(seq 1 60); do curl -fsS "$url" >/dev/null && break; sleep 1; done
 curl -fsS "$url" >/dev/null
done
cd "$TMP"
npm install --no-save --silent @playwright/test@1.56.1 @axe-core/playwright@4.10.2
npx playwright install chromium
cp "$ROOT/web/e2e/mobile-a11y.spec.cjs" .
npx playwright test mobile-a11y.spec.cjs --workers=2 --reporter=line --output="$ACADEMY_EVIDENCE/playwright"
echo "Screenshots for visual review: $ACADEMY_EVIDENCE/screens"
