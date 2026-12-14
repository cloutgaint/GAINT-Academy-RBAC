#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Use the same dependency manifest, security audit and native configuration
# as the maintained Android build path.
exec bash scripts/phase03-05-native.sh
