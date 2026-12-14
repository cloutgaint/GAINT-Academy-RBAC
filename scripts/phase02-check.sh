#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export NVM_DIR="$HOME/.nvm"
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
 set +u; source "$NVM_DIR/nvm.sh"; nvm use 22; set -u
fi
(cd web && npm ci && node --test tests/*.test.js && npm run build && npm audit)
echo "Web checks passed. Native device acceptance and prototype dependency audit remain separate gates."
