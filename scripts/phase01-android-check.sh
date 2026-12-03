#!/usr/bin/env bash
set -euo pipefail
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"
export PATH="$SDK/platform-tools:$SDK/cmdline-tools/latest/bin:$SDK/emulator:$PATH"
echo "Android SDK: $SDK"
java -version
missing=0
for tool in "$SDK/cmdline-tools/latest/bin/sdkmanager" "$SDK/platform-tools/adb"; do
  if [[ ! -x "$tool" ]]; then echo "Missing: $tool"; missing=1; fi
done
for folder in platforms build-tools; do
  if [[ ! -d "$SDK/$folder" ]] || ! find "$SDK/$folder" -mindepth 1 -maxdepth 1 -type d | grep -q .; then
    echo "Missing SDK packages: $folder"; missing=1
  fi
done
if (( missing )); then
  echo "Install Android Studio SDK command-line tools, platform and build tools matching the Expo native project."
  echo "https://developer.android.com/studio"
  exit 1
fi
"$SDK/cmdline-tools/latest/bin/sdkmanager" --list_installed
"$SDK/platform-tools/adb" devices -l
"$SDK/platform-tools/adb" devices | awk '$2=="device"{ok=1} END{exit !ok}'
echo "SDK components and connected device detected; native build still requires validation."
