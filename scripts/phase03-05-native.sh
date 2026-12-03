#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
export NVM_DIR="$HOME/.nvm"
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
  set +u
  source "$NVM_DIR/nvm.sh"
  nvm use 22
  set -u
fi
: "${VITE_API_URL:?Set VITE_API_URL to a local test backend URL}"
node -e 'const u=new URL(process.env.VITE_API_URL); if(!["http:","https:"].includes(u.protocol)||u.username||u.password||u.pathname!=="/"||u.search||u.hash) throw Error("Use an API origin only")'
POC="$(mktemp -d "${TMPDIR:-/tmp}/gaint-native.XXXXXXXX")"
echo "Prototype directory: $POC"
(cd web && npm ci && VITE_NATIVE_POC=true npm run build -- --outDir "$POC/dist")
cd "$POC"
cp "$ROOT/native-app/package.json" "$ROOT/native-app/capacitor.config.json" .
npm install
npm audit --audit-level=high
npx cap add android
cp "$ROOT/native-poc/android/"*.java android/app/src/main/java/com/gaint/academy/poc/
python3 - <<'PY'
from pathlib import Path
p=Path("android/app/src/main/AndroidManifest.xml")
s=p.read_text()
for permission in ("ACCESS_COARSE_LOCATION","ACCESS_FINE_LOCATION","POST_NOTIFICATIONS"):
    name="android.permission."+permission
    if name not in s:
        s=s.replace("</manifest>",f'    <uses-permission android:name="{name}" />\n</manifest>')
s=s.replace("<application", "<application android:allowBackup=\"false\"",1) if "android:allowBackup=" not in s else s.replace('android:allowBackup="true"','android:allowBackup="false"')
p.write_text(s)
PY
npx cap sync android
npx cap doctor
if [[ "${BUILD_ANDROID:-0}" == 1 ]]; then
  (cd android && ./gradlew assembleDebug)
  echo "APK: $POC/android/app/build/outputs/apk/debug/app-debug.apk"
fi
echo "Prototype generated at $POC"
echo "HTTP API access may require debug-only native configuration."
echo "Use synthetic test data only: Android Keystore plugin requires native runtime validation."
