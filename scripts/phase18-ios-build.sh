#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
[[ "$(uname -s)" == Darwin ]] || { echo "iOS build requires macOS and Xcode" >&2; exit 1; }
xcodebuild -version
: "${VITE_API_URL:?Set trusted HTTPS API origin}"
node -e 'const u=new URL(process.env.VITE_API_URL); if(u.protocol!=="https:"||u.username||u.password||u.pathname!=="/"||u.search||u.hash) throw Error("Use HTTPS origin only")'
BUILD_DIR="$(mktemp -d "${TMPDIR:-/tmp}/gaint-ios.XXXXXXXX")"
(cd web && npm ci && VITE_NATIVE_APP=true npm run build -- --outDir "$BUILD_DIR/dist")
cd "$BUILD_DIR"
cp "$ROOT/native-app/package.json" "$ROOT/native-app/capacitor.config.json" .
 # iOS QR scanning uses Camera + local jsQR; ML Kit is Android-only here.
npm pkg delete 'dependencies.@capacitor-mlkit/barcode-scanning' 'devDependencies.@capacitor-mlkit/barcode-scanning'
npm install @capacitor/ios@8.6.3 @capacitor/app@^8.0.0
npx cap add ios --packagemanager CocoaPods
cp "$ROOT/native-poc/ios/"*.swift ios/App/App/
python3 "$ROOT/scripts/ios-native-config.py" "$BUILD_DIR" "$VITE_API_URL"
npx cap sync ios
python3 - <<'PY'
from pathlib import Path
p=Path('ios/App/Podfile')
s=p.read_text()
marker="target 'App' do"
if marker not in s: raise RuntimeError('Missing App pod target')
p.write_text(s.replace(marker, marker+"\n  pod 'razorpay-pod', '~> 1.3'",1))
PY
(cd ios/App && pod install)

xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
if [[ "${EXPORT_IPA:-0}" == 1 ]]; then
  : "${IOS_EXPORT_OPTIONS:?Provide export options plist}"
  : "${IOS_TEAM_ID:?Provide Apple development team}"
  : "${IOS_APS_ENVIRONMENT:=production}"
  [[ "$IOS_APS_ENVIRONMENT" == production || "$IOS_APS_ENVIRONMENT" == development ]] || exit 1
  xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release ACADEMY_APS_ENVIRONMENT="$IOS_APS_ENVIRONMENT" -destination 'generic/platform=iOS' DEVELOPMENT_TEAM="$IOS_TEAM_ID" -archivePath "$BUILD_DIR/Academy.xcarchive" archive
  xcodebuild -exportArchive -archivePath "$BUILD_DIR/Academy.xcarchive" -exportOptionsPlist "$IOS_EXPORT_OPTIONS" -exportPath "$BUILD_DIR/export"
fi
echo "iOS build directory: $BUILD_DIR"
