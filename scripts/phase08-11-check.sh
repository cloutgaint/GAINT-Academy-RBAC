#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
  set +u
  source "$NVM_DIR/nvm.sh"
  nvm use 22 >/dev/null
  set -u
fi

(
  cd backend
  ../.venv/bin/python -m pytest -q \
    tests/test_phase08_11_workflows.py \
    tests/test_academic_workflows.py \
    tests/test_rbac_security.py
)

(
  cd web
  node --test tests/*.test.js
  npm run build
  npm audit --audit-level=high
)

echo "Phases 08–11 automated acceptance: PASS"
echo "Payment and push delivery require approved deployment credentials."
