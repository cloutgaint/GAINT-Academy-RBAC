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
: "${VITE_API_URL:?Set VITE_API_URL to a trusted HTTPS API origin}"
node -e 'const u=new URL(process.env.VITE_API_URL); if(u.protocol!=="https:"||u.username||u.password||u.pathname!=="/"||u.search||u.hash) throw Error("Use a trusted HTTPS API origin only")'
BUILD_DIR="$(mktemp -d "${TMPDIR:-/tmp}/gaint-native.XXXXXXXX")"
echo "Native build directory: $BUILD_DIR"
(cd web && npm ci && VITE_NATIVE_APP=true npm run build -- --outDir "$BUILD_DIR/dist")
cd "$BUILD_DIR"
cp "$ROOT/native-app/package.json" "$ROOT/native-app/package-lock.json" "$ROOT/native-app/capacitor.config.json" .
npm ci
npm audit --audit-level=high
npx cap add android
python3 "$ROOT/scripts/android-release-config.py" "$BUILD_DIR" "$ROOT/native-app/release.json"
mkdir -p android/app/src/main/java/com/gaint/academy
cp "$ROOT/native-poc/android/"*.java android/app/src/main/java/com/gaint/academy/
python3 "$ROOT/scripts/android-assets.py" android/app/src/main/res "$ROOT/mobile/assets/icon.png" "$ROOT/mobile/assets/adaptive-icon.png"
python3 - <<'PY'
from pathlib import Path
p=Path("android/app/src/main/AndroidManifest.xml")
s=p.read_text()
for permission in ("CAMERA","ACCESS_COARSE_LOCATION","ACCESS_FINE_LOCATION","POST_NOTIFICATIONS","INTERNET","USE_BIOMETRIC"):
    name="android.permission."+permission
    if name not in s:
        s=s.replace("</manifest>",f'    <uses-permission android:name="{name}" />\n</manifest>')
s=s.replace("<application", "<application android:allowBackup=\"false\"",1) if "android:allowBackup=" not in s else s.replace('android:allowBackup="true"','android:allowBackup="false"')
p.write_text(s)
PY
python3 "$ROOT/scripts/android-background-config.py" "$BUILD_DIR" "$VITE_API_URL"
# Pin native payment and biometric SDKs in the generated project.
printf '\n dependencies { implementation "com.razorpay:checkout:1.6.40"; implementation "androidx.biometric:biometric:1.1.0" }\n' >> android/app/build.gradle
npx cap sync android
npx cap doctor
if [[ "${BUILD_ANDROID:-0}" == 1 ]]; then
  (cd android && ./gradlew assembleDebug)
  mkdir -p "$ROOT/artifacts"
  cp android/app/build/outputs/apk/debug/app-debug.apk "$ROOT/artifacts/gaint-academy-debug.apk"
  echo "APK: $ROOT/artifacts/gaint-academy-debug.apk"
fi
echo "Native project generated at $BUILD_DIR"
echo "Package: com.gaint.academy"
echo "A reachable HTTPS API origin is required. Physical-device acceptance remains a separate gate."
