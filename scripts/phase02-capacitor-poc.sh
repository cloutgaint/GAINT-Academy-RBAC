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
POC="$(mktemp -d "${TMPDIR:-/tmp}/gaint-capacitor.XXXXXXXX")"
echo "Prototype directory: $POC"
(cd web && npm ci && VITE_NATIVE_POC=true npm run build -- --outDir "$POC/dist")
cd "$POC"
npm init -y >/dev/null
# Resolve a common major and record exact versions in this isolated lockfile.
npm install --save-exact @capacitor/core@8 @capacitor/android@8
npm install --save-dev --save-exact @capacitor/cli@8
cat > capacitor.config.json <<'JSON'
{
  "appId": "com.gaint.academy.poc",
  "appName": "GAINT Academy Prototype",
  "webDir": "dist",
  "server": {
    "hostname": "localhost",
    "androidScheme": "https"
  }
}
JSON
npx cap add android
cp "$ROOT/native-poc/android/"*.java android/app/src/main/java/com/gaint/academy/poc/
npx cap sync android
echo "Prototype generated at $POC"
echo "No APK has been built. HTTP API access may require debug-only native configuration."
echo "Use synthetic test data only: Android Keystore plugin requires native runtime validation."
