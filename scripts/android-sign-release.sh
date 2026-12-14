#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
ROOT="$PWD"
: "${VITE_API_URL:?Set approved HTTPS API origin}"
: "${ACADEMY_KEYSTORE:?Set absolute keystore path outside repository}"
: "${ACADEMY_KEY_ALIAS:?Set key alias}"
: "${ACADEMY_STORE_PASSWORD:?Supply securely in environment}"
: "${ACADEMY_KEY_PASSWORD:?Supply securely in environment}"
[[ "$VITE_API_URL" == https://* ]] || { echo "HTTPS required"; exit 1; }
python3 - <<'PY'
import os
from urllib.parse import urlparse
u=urlparse(os.environ["VITE_API_URL"])
if u.scheme!="https" or not u.hostname or u.username or u.password or u.path not in ("", "/") or u.query or u.fragment:
    raise SystemExit("VITE_API_URL must be an HTTPS origin without credentials, path, query or fragment")
PY
[[ -f "$ACADEMY_KEYSTORE" && "$ACADEMY_KEYSTORE" == /* ]] || exit 1
KEY="$(realpath "$ACADEMY_KEYSTORE")"
case "$KEY" in "$ROOT"/*) echo "Keystore must be outside repository"; exit 1;; esac
MODE="$(stat -c %a "$KEY")"
(( (8#$MODE & 8#077) == 0 )) || { echo "Keystore permissions must deny group/other access (0600 or stricter)"; exit 1; }
export ACADEMY_KEYSTORE="$KEY"
: "${ACADEMY_RELEASE_APPROVAL:?Set only after reviewing acceptance evidence}"
[[ "$ACADEMY_RELEASE_APPROVAL" == APPROVED ]] || exit 1
LOG="$(mktemp)"
trap 'rm -f "$LOG"' EXIT
BUILD_ANDROID=0 VITE_API_URL="$VITE_API_URL" bash scripts/phase03-05-native.sh | tee "$LOG"
NATIVE="$(sed -n 's/^Native project generated at //p' "$LOG" | tail -1)"
[[ -f "$NATIVE/android/app/build.gradle" ]] || exit 1
cat >> "$NATIVE/android/app/build.gradle" <<'GRADLE'

android {
    signingConfigs {
        academyRelease {
            storeFile file(System.getenv("ACADEMY_KEYSTORE"))
            storePassword System.getenv("ACADEMY_STORE_PASSWORD")
            keyAlias System.getenv("ACADEMY_KEY_ALIAS")
            keyPassword System.getenv("ACADEMY_KEY_PASSWORD")
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.academyRelease
        }
    }
}
GRADLE
(cd "$NATIVE/android" && ./gradlew --no-daemon assembleRelease bundleRelease)
APK="$NATIVE/android/app/build/outputs/apk/release/app-release.apk"
AAB="$NATIVE/android/app/build/outputs/bundle/release/app-release.aab"
[[ -f "$APK" && -f "$AAB" ]] || exit 1
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
APKSIGNER="$(find "$SDK/build-tools" -name apksigner -type f | sort -V | tail -1)"
[[ -x "$APKSIGNER" ]] || exit 1
OUT="$ROOT/artifacts/release-$(python3 -c 'import json;print(json.load(open("native-app/release.json"))["versionName"])')"
[[ ! -e "$OUT" ]] || { echo "Release evidence directory already exists: $OUT"; exit 1; }
mkdir -p "$OUT"
"$APKSIGNER" verify --verbose --print-certs "$APK" | tee "$OUT/SIGNATURE.txt"
jarsigner -verify "$AAB" | tee -a "$OUT/SIGNATURE.txt"
cp "$APK" "$AAB" "$OUT/"
(cd "$OUT" && sha256sum app-release.apk app-release.aab > SHA256SUMS)
git rev-parse HEAD > "$OUT/SOURCE_COMMIT"
cp native-app/release.json "$OUT/RELEASE.json"
{
  echo "api_origin=$VITE_API_URL"
  echo "built_at_utc=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "approval=$ACADEMY_RELEASE_APPROVAL"
} > "$OUT/BUILD_EVIDENCE"
echo "Signed candidate artifacts: $OUT"
echo "Package ID com.gaint.academy; candidate is not approved for store publication until the recorded gates pass."
