#!/usr/bin/env bash
# Phase 05 physical-device visual acceptance capture.
# Installs/launches the native build via android-device-check.sh, then records
# device facts, screenshots in portrait/landscape, font scale 1.3 and dark mode
# while a person walks through every role. The person signs off in the
# generated checklist; this script cannot judge visual quality on its own.
set -euo pipefail
cd "$(dirname "$0")/.."
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"; ADB="$SDK/platform-tools/adb"
: "${ANDROID_SERIAL:?Set ANDROID_SERIAL to the authorized physical test device serial}"
[[ "$("$ADB" -s "$ANDROID_SERIAL" get-state)" == device ]] || { echo "Device not authorized/attached"; exit 1; }
[[ "$("$ADB" -s "$ANDROID_SERIAL" shell getprop ro.kernel.qemu | tr -d '\r')" != 1 ]] || { echo "Emulator detected; a physical device is required"; exit 1; }
OUT="$(mktemp -d "$HOME/gaint-device-visual.XXXXXXXX")"; chmod 700 "$OUT"
[[ "${SKIP_INSTALL:-0}" == 1 ]] || bash scripts/android-device-check.sh
a(){ "$ADB" -s "$ANDROID_SERIAL" "$@"; }
{ echo "model: $(a shell getprop ro.product.model)"; echo "android: $(a shell getprop ro.build.version.release)"; a shell wm size; a shell wm density; } | tr -d '\r' > "$OUT/device.txt"
ORIG_FONT="$(a shell settings get system font_scale | tr -d '\r')"
restore(){ a shell settings put system font_scale "${ORIG_FONT:-1.0}" || true; a shell settings put system accelerometer_rotation 1 || true; a shell cmd uimode night auto >/dev/null 2>&1 || true; }
trap restore EXIT
shot(){ a exec-out screencap -p > "$OUT/$1.png"; echo "captured $1"; }
CHECKLIST="$OUT/checklist.md"
cat > "$CHECKLIST" <<MD
# Physical device visual acceptance — $(tr '\n' ' ' < "$OUT/device.txt")
Tick each item after inspecting the device and the screenshots in this folder.
MD
for role in admin teacher student parent accounts hr campus auditor; do
  for mode in portrait landscape font130 dark; do
    case $mode in
      portrait) a shell settings put system accelerometer_rotation 0; a shell settings put system user_rotation 0;;
      landscape) a shell settings put system user_rotation 1;;
      font130) a shell settings put system user_rotation 0; a shell settings put system font_scale 1.3;;
      dark) a shell settings put system font_scale "${ORIG_FONT:-1.0}"; a shell cmd uimode night yes >/dev/null;;
    esac
    read -rp "[$role/$mode] Sign in as $role@gaintacademy.com, open Dashboard, the Modules sheet and one data page, then press Enter to capture... " _
    shot "$role-$mode-dashboard"
    read -rp "  Now open a form or table page and press Enter... " _
    shot "$role-$mode-page"
    a shell cmd uimode night no >/dev/null 2>&1 || true
    echo "- [ ] $role / $mode: no clipped text, no horizontal scroll, safe areas clear of notch and gesture bar, tap targets usable, back navigation works" >> "$CHECKLIST"
  done
done
echo "- [ ] Keyboard does not cover focused inputs on login and forms" >> "$CHECKLIST"
echo "- [ ] TalkBack announces navigation, buttons and form labels on login and dashboard" >> "$CHECKLIST"
echo "Evidence: $OUT  — complete $CHECKLIST and attach it to the release record."
