#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
[[ "$(uname -s)" == Darwin ]] || { echo "iOS build requires macOS and Xcode" >&2; exit 1; }
xcodebuild -version
: "${VITE_API_URL:?Set HTTPS API URL for iOS build}"
[[ "$VITE_API_URL" == https://* ]] || { echo "HTTPS API required" >&2; exit 1; }
export VITE_API_URL
(cd web && npm ci && npm run build)
cd native-app
npm ci
npm install --no-save --package-lock=false @capacitor/ios@8.6.3
rm -rf dist
cp -R "$ROOT/web/dist" dist
if [[ ! -d ios ]]; then npx cap add ios; fi
npx cap sync ios
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
