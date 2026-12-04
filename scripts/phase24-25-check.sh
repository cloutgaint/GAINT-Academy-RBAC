#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
required=(
  docs/ARCHITECTURE.md docs/API.md docs/openapi.json docs/DATABASE.md
  docs/USER-MANUALS.md docs/INSTITUTION-GUIDES.md docs/INSTALLATION.md
  docs/SECURITY.md docs/TESTING-REPORT.md docs/RELEASE.md docs/MAINTENANCE.md
  docs/PLAY-STORE-LISTING.md docs/PRIVACY-POLICY-DRAFT.md docs/DATA-SAFETY-DRAFT.md
  docs/MANAGEMENT-APPROVAL.md docs/HANDOVER.md PHASE_IMPLEMENTATION_TRACKER.md
  native-app/release.json native-app/package-lock.json
)
for file in "${required[@]}"; do [[ -s "$file" ]] || { echo "Missing handover deliverable: $file"; exit 1; }; done
python3 -m json.tool native-app/release.json >/dev/null
python3 -m json.tool docs/openapi.json >/dev/null
bash -n scripts/android-sign-release.sh scripts/phase03-05-native.sh
(cd web && npm test && npm run build)

version="$(python3 -c 'import json;print(json.load(open("native-app/release.json"))["versionName"])')"
release_dir="${RELEASE_DIR:-$ROOT/artifacts/release-$version}"
if [[ -d "$release_dir" ]]; then
  (cd "$release_dir" && sha256sum -c SHA256SUMS)
  SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
  APKSIGNER="$(find "$SDK/build-tools" -name apksigner -type f | sort -V | tail -1)"
  "$APKSIGNER" verify --verbose --print-certs "$release_dir/app-release.apk"
  jarsigner -verify "$release_dir/app-release.aab"
  echo "Signed release artifacts verified: $release_dir"
else
  echo "Preflight passed. Signed artifacts are correctly absent until approved signing inputs are supplied."
fi
