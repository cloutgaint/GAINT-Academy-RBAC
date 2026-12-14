#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
python -m pip check
(cd backend && python -m pytest -v --tb=short -W error::DeprecationWarning)
bash scripts/academic-browser-check.sh
if [ -z "${ACADEMY_TEST_POSTGRES:-}" ]; then
 echo "Dedicated PostgreSQL test URL required for final acceptance"; exit 1
fi
(cd backend && python -m pytest tests/test_academic_workflows.py -v --tb=short -W error::DeprecationWarning)
echo "Automated acceptance passed. Review saved PDF and browser evidence before final sign-off."
