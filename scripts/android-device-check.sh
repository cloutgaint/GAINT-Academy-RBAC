#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
: "${VITE_API_URL:?Set a reachable HTTPS test API origin}"
[[ "$VITE_API_URL" == https://* ]] || { echo "HTTPS required for native acceptance"; exit 1; }
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
ADB="$SDK/platform-tools/adb"
[[ -x "$ADB" ]] || { echo "Android SDK platform-tools missing"; exit 1; }
"$ADB" devices -l
: "${ANDROID_SERIAL:?Set ANDROID_SERIAL to the authorized test device serial}"
[[ "$("$ADB" -s "$ANDROID_SERIAL" get-state)" == device ]] || exit 1
curl --fail --silent --show-error --max-time 15 "${VITE_API_URL%/}/health"
LOG="$(mktemp)"
trap 'rm -f "$LOG"' EXIT
BUILD_ANDROID=1 bash scripts/phase03-05-native.sh | tee "$LOG"
APK="$(sed -n 's/^APK: //p' "$LOG" | tail -1)"
[[ -f "$APK" ]] || { echo "APK not generated"; exit 1; }
"$ADB" -s "$ANDROID_SERIAL" install -r "$APK"
"$ADB" -s "$ANDROID_SERIAL" shell am start -W -n com.gaint.academy.poc/.MainActivity
"$ADB" -s "$ANDROID_SERIAL" shell pidof com.gaint.academy.poc
echo "APK installed and process started. Functional device checks remain mandatory."
echo "APK: $APK"
sha256sum "$APK"
