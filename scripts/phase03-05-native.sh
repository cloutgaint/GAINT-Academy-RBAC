#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
export NVM_DIR="$HOME/.nvm"
# Keep an already activated Node 22 (including actions/setup-node).
# nvm may exist on CI images without having Node 22 installed.
if [[ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || true)" != "22" ]] && [[ -s "$NVM_DIR/nvm.sh" ]]; then
  set +u
  source "$NVM_DIR/nvm.sh"
  nvm use 22 || { nvm install 22 && nvm use 22; }
  set -u
fi
[[ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null)" == "22" ]] || { echo "Node.js 22 required"; exit 1; }
: "${VITE_API_URL:?Set VITE_API_URL to a trusted HTTPS API origin}"
node -e 'const u=new URL(process.env.VITE_API_URL); if(u.protocol!=="https:"||u.username||u.password||u.pathname!=="/"||u.search||u.hash) throw Error("Use a trusted HTTPS API origin only")'
if [[ "${RELEASE_ANDROID:-0}" == 1 ]]; then
  : "${GAINT_RELEASE_API_APPROVED:?Explicit approved API origin required}"
  [[ "$VITE_API_URL" == "$GAINT_RELEASE_API_APPROVED" ]] || { echo "Release API origin mismatch"; exit 1; }
  node -e 'const h=new URL(process.env.VITE_API_URL).hostname; if(h==="localhost"||h.endsWith(".invalid")||h.endsWith(".test")||h.endsWith(".localhost")||/^[0-9.]+$/.test(h)) throw Error("Release requires approved DNS origin")'
fi
BUILD_DIR="$(mktemp -d "${TMPDIR:-/tmp}/gaint-native.XXXXXXXX")"
echo "Native build directory: $BUILD_DIR"
(cd web && npm ci && VITE_NATIVE_APP=true npm run build -- --outDir "$BUILD_DIR/dist")
cd "$BUILD_DIR"
cp "$ROOT/native-app/package.json" "$ROOT/native-app/package-lock.json" "$ROOT/native-app/capacitor.config.json" .
npm ci
npm audit --audit-level=high
npx cap add android
if [[ -n "${GAINT_FIREBASE_ANDROID_CONFIG:-}" ]]; then
  python3 - "$GAINT_FIREBASE_ANDROID_CONFIG" <<'PY'
import json,sys,shutil
from pathlib import Path
source=Path(sys.argv[1]); data=json.loads(source.read_text())
if not any(c.get("client_info",{}).get("android_client_info",{}).get("package_name")=="com.gaint.academy" for c in data.get("client",[])):
    raise SystemExit("Firebase Android package mismatch")
shutil.copyfile(source,"android/app/google-services.json")
PY
fi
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
# Pin native payment SDK in the generated project.
printf '\n dependencies { implementation "com.razorpay:checkout:1.6.40"; implementation "androidx.work:work-runtime:2.10.5"; implementation "androidx.biometric:biometric:1.1.0" }\n' >> android/app/build.gradle
npx cap sync android
npx cap doctor
if [[ "${BUILD_ANDROID:-0}" == 1 ]]; then
  (cd android && ./gradlew --no-daemon --max-workers=2 assembleDebug)
  mkdir -p "$ROOT/artifacts"
  cp android/app/build/outputs/apk/debug/app-debug.apk "$ROOT/artifacts/gaint-academy-debug.apk"
  mkdir -p "$ROOT/artifacts/android-reports"
  python3 "$ROOT/scripts/android-manifest-audit.py" "$(find android/app/build/intermediates/merged_manifests/debug -name AndroidManifest.xml | head -1)" --report "$ROOT/artifacts/android-reports/manifest-audit-debug.json" >/dev/null
  echo "APK: $ROOT/artifacts/gaint-academy-debug.apk"
  if [[ "${VERIFY_ANDROID:-0}" == 1 ]]; then
    mkdir -p "$ROOT/artifacts/android-reports"
    (cd android && ./gradlew --version && ./gradlew :app:dependencies --configuration debugRuntimeClasspath) > "$ROOT/artifacts/android-reports/gradle-dependencies.txt"
    status=0
    (cd android && ./gradlew :app:lintDebug :app:testDebugUnitTest --continue) || status=$?
    cp -a android/app/build/reports/. "$ROOT/artifacts/android-reports/"
    if [[ -d android/app/build/test-results ]]; then cp -a android/app/build/test-results "$ROOT/artifacts/android-reports/"; fi
    sha256sum "$ROOT/artifacts/gaint-academy-debug.apk" > "$ROOT/artifacts/android-reports/apk-sha256.txt"
    [[ "$status" == 0 ]] || exit "$status"
  fi
fi
if [[ "${RELEASE_ANDROID:-0}" == 1 ]]; then
  python3 "$ROOT/scripts/android-signing-config.py" android/app/build.gradle
  (cd android && ./gradlew --no-daemon --max-workers=2 :app:assembleRelease :app:bundleRelease :app:lintRelease :app:testReleaseUnitTest)
  mkdir -p "$ROOT/artifacts/android-release"
  python3 "$ROOT/scripts/android-manifest-audit.py" --release "$(find android/app/build/intermediates/merged_manifests/release -name AndroidManifest.xml | head -1)" --report "$ROOT/artifacts/android-release/manifest-audit.json" >/dev/null
  cp android/app/build/outputs/apk/release/*.apk "$ROOT/artifacts/android-release/"
  cp android/app/build/outputs/bundle/release/*.aab "$ROOT/artifacts/android-release/"
  (cd "$ROOT/artifacts/android-release" && sha256sum *.apk *.aab > SHA256SUMS)
fi
echo "Native project generated at $BUILD_DIR"
echo "Package: com.gaint.academy"
echo "A reachable HTTPS API origin is required. Physical-device acceptance remains a separate gate."
