# Continuous bus tracking, QR fallback and native downloads

Implemented on `main`, 2026-12-07. No deployed server was changed. The source
changes below follow the earlier student-background/mobile-layout verification.
Long regression and physical-device checks are handed off to the terminal at the
user's request; earlier APK/browser reports do not certify these latest changes.

- **Continuous Android school-bus tracking:** administrators and campus operators
  explicitly start the device on a selected vehicle. The private foreground
  service verifies the operator, tenant, campus and vehicle with a live no-store
  policy endpoint. It uploads fresh positions to the existing vehicle API,
  accepts its HTTP 201 response and keeps an ongoing Stop notification. A bus
  session is bounded to four hours or token expiry. Transient network/server
  errors pause GPS and retry live authorization before resuming; stale queued
  coordinates are discarded. TLS/auth/permission failures, stop, logout, scope
  changes and task removal end tracking. The browser's foreground retry also
  discards old fixes. Students cannot start a vehicle publisher.
- **Real QR fallback:** the native Google scanner falls back to Camera plus
  bundled ML Kit image decoding if its module is unavailable. Missing browser
  `BarcodeDetector` uses lazy local jsQR decoding. Image uploads and older
  WebViews support image load events without requiring `createImageBitmap` or
  `Image.decode`. Permission denial/cancellation never opens another camera.
  QR contents still require server identity/attendance verification.
- **Native documents/PDFs:** authorized Blob bytes pass through a shared download
  helper to an Android private-cache FileProvider URI and a read-only viewer.
  Receipts, report cards, HR/compliance PDFs, identity previews, learning material
  and CSV exports use it. No bearer token or remote URL is given to a viewer.
  Filename, MIME/signature, size and source-session checks reject unsafe or stale
  responses. Cache size/age are bounded; token/scope changes and logout revoke
  grants and clear private files. PDF, common images/Office formats, text/CSV/JSON
  and permitted MP4/MP3 learning materials are supported. An installed viewer is
  required for the selected file type; failures are shown rather than reporting
  a successful download. Browsers keep normal downloads.

Quick checks passed: **41 web unit tests**, production web build, **33 JVM tracking
rule checks**, **5 Python build-helper/backup tests** and PowerShell script parsing.
The QR tests decode an actual independently encoded QR image. No long regression
was repeated for these changes. The earlier temporary Python 3.12 and JDK 21
runtimes are unavailable, so latest API integration/native compilation are not
claimed as verified. Source syntax checks passed.

## Terminal checks on Windows

Prerequisites: Python 3.12, Node/npm, JDK 21 and Android SDK. Use an approved,
handset-reachable HTTPS test API for device testing. These commands create an
isolated test environment/project and do not deploy to a server.

```powershell
# One-time backend test environment
py -3.12 -m venv .backups/acceptance-venv
$env:PYTHON = (Resolve-Path .backups/acceptance-venv/Scripts/python.exe).Path
& $env:PYTHON -m pip install -r backend/requirements-testing.txt

# Short checks for these changes
npm --prefix web test
npm --prefix web run build
Push-Location backend
& $env:PYTHON -m pytest -q tests/test_bus_tracking.py tests/test_background_tracking.py tests/test_rbac_security.py
Pop-Location

# Full backend, browser, web/mobile and audit regression
./scripts/phase22-23-acceptance.ps1 -Python $env:PYTHON

# Native assembly, lint, tracking-rule checks and signature verification
# Set JAVA_HOME to JDK 21 and ANDROID_HOME to your SDK first.
./scripts/mobile-native-check.ps1 -ApiOrigin https://YOUR-APPROVED-TEST-API -Python $env:PYTHON
```

For the full gate, install locked mobile dependencies with `npm --prefix mobile ci`
and Playwright Chromium with `npm --prefix web exec -- playwright install chromium`
if they are not already present. The new Windows native script copies the actual
plugins/service, applies permissions/private document paths, packages the shared
frontend, builds and lints the APK, and prints its output path. It leaves the
existing versioned APK untouched.

Physical checks still required: lock/switch apps during a bus trip, lose/restore
network, revoke operator permissions, stop/dismiss the notification, expire/switch
the session, scan without Google scan support, deny/cancel camera permission,
open PDFs/receipts/learning files and sign out while a download is in flight.
iOS background/native document bridging remains outside this Android implementation.
