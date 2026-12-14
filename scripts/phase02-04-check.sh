#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$PWD"

export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
  set +u
  source "$NVM_DIR/nvm.sh"
  nvm use 22 >/dev/null
  set -u
fi

python3 - <<'PY'
import json
from pathlib import Path

config = json.loads(Path("mobile/app.json").read_text())["expo"]
assert config["android"]["package"] == "com.gaint.academy"
assert config["ios"]["bundleIdentifier"] == "com.gaint.academy"
assert Path("mobile/assets/icon.png").is_file()
assert Path("mobile/assets/adaptive-icon.png").is_file()
assert Path("mobile/android/app/build.gradle").is_file()
assert Path("mobile/ios/GAINTAcademy.xcodeproj/project.pbxproj").is_file()
print("Mobile identifiers, assets, and native projects: PASS")
PY

(
  cd backend
  ../.venv/bin/python -m pytest -q tests/test_auth_lifecycle.py tests/test_rbac_security.py
)

(
  cd mobile
  npx expo-doctor
  npm test
  npm audit --audit-level=high
  export_dir="$(mktemp -d "${TMPDIR:-/tmp}/gaint-expo-export.XXXXXXXX")"
  npx expo export --platform android --output-dir "$export_dir"
  echo "Expo export: $export_dir"
)

(
  cd web
  node --test tests/*.test.js
  npm run build
  npm audit --audit-level=high
)

if [[ "${BUILD_ANDROID:-0}" == 1 ]]; then
  export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
  export ANDROID_SDK_ROOT="$ANDROID_HOME"
  export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
  (
    cd mobile/android
    ./gradlew --no-daemon --console=plain assembleDebug
  )
  echo "APK: $ROOT/mobile/android/app/build/outputs/apk/debug/app-debug.apk"
fi

if [[ "${DEVICE_ACCEPTANCE:-0}" == 1 ]]; then
  : "${ANDROID_HOME:=$HOME/Android/Sdk}"
  export PATH="$ANDROID_HOME/platform-tools:$PATH"
  serial="$(adb devices | awk 'NR > 1 && $2 == "device" {print $1; exit}')"
  if [[ -z "$serial" ]]; then
    echo "No booted Android device or emulator is visible to ADB." >&2
    exit 1
  fi
  apk="$ROOT/mobile/android/app/build/outputs/apk/debug/app-debug.apk"
  [[ -f "$apk" ]] || { echo "Build the APK with BUILD_ANDROID=1 first." >&2; exit 1; }
  adb -s "$serial" install -r "$apk"
  adb -s "$serial" shell am force-stop com.gaint.academy
  adb -s "$serial" shell am start -W -n com.gaint.academy/.MainActivity
  sleep 5
  adb -s "$serial" shell pidof com.gaint.academy >/dev/null
  echo "Android launch on $serial: PASS"
fi

echo "Automated Phase 02–04 checks: PASS"
echo "Physical Android and macOS/iOS acceptance remain explicit external gates."
