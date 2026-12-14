#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/phase01-check.sh
bash scripts/phase02-check.sh
