#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/.."
export NVM_DIR="$HOME/.nvm"
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
  source "$NVM_DIR/nvm.sh"
  nvm use 22 || exit 1
fi
status=0
for project in web mobile; do
  echo "========== $project dependency audit =========="
  (cd "$project" && npm audit --json) || status=1
done
exit "$status"
