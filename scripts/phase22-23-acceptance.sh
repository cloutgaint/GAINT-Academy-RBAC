#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PYTHON="${PYTHON:-$ROOT/.venv/bin/python}"
if [[ ! -x "$PYTHON" ]]; then
  PYTHON="$(command -v python3)"
fi
export PYTHON

"$PYTHON" -c 'import pytest' || {
  echo "pytest is required; install backend/requirements.txt into the selected Python environment." >&2
  exit 1
}

(
  cd "$ROOT/backend"
  "$PYTHON" -m pytest -q
)
"$PYTHON" -m unittest discover -s "$ROOT/scripts/tests" -v
"$PYTHON" -m pip_audit
"$PYTHON" "$ROOT/scripts/phase23-local-performance.py" --output "$ROOT/artifacts/phase23-local-performance.json"
(
  cd "$ROOT/web"
  npm audit --audit-level=moderate
  npm test
  npm run build
  if [[ "${SKIP_BROWSER_E2E:-0}" != 1 ]]; then
    npm run test:e2e
  else
    echo "Browser E2E explicitly skipped (SKIP_BROWSER_E2E=1)."
  fi
)
(
  cd "$ROOT/mobile"
  npm audit --audit-level=moderate
  npm test
  npm exec --no -- expo export --platform android --output-dir dist/acceptance-android
  npm exec --no -- expo export --platform ios --output-dir dist/acceptance-ios
)
(cd "$ROOT/native-app" && npm audit --audit-level=moderate)

if [[ "${SKIP_BROWSER_E2E:-0}" == 1 ]]; then
  echo "Acceptance incomplete: browser regression was skipped." >&2
  exit 2
fi

cat <<'EOF'
Automated Phase 22–23 checks passed.
This does not certify three-institution UAT, physical-device behavior,
production-provider integrations, penetration testing, or production recovery readiness.
EOF
