# Mobile functionality, layouts and Android background location

Verification follow-up: 2026-12-07. Primary mobile target: Capacitor shared web
frontend. No deployed server or existing versioned APK was modified.

This is the earlier student/layout verification snapshot. Subsequent continuous
bus, QR and native document changes, quick results and terminal commands are in
[the latest implementation handoff](mobile-bus-qr-downloads.md). Earlier APK/source
hash reports do not represent those later additions.

## Implemented behavior

The shared mobile interface now has broader functional verification in addition
to navigation checks. Real local API-backed browser workflows exercise event
creation (administrator and teacher), student profile saving, linked-child leave
requests, fee structures, HR departments, campus vehicle registration and auditor
read-only controls/PDF export. Every role's authorized module navigation also
checks that its API requests succeed. These are representative business flows;
institution-specific module UAT and physical-device parity remain separate gates.

Mobile controls use constrained widths, 16px form text and adequate touch sizes.
Profile saving disables repeated submissions while a request is pending. Simple
tables keep header-derived card labels; merged or multi-row headers keep their
table semantics inside a labelled, keyboard-scrollable region. Header text
changes update labels, and observers cancel scheduled work on unmount.

Android student safety now provides a separately consented background-sharing
session for Transport, School hours or Field trip. Users start it while the app
is visible. A location foreground service maintains an ongoing notification with
Stop sharing; dismissing the notification also stops the session. It can continue
while another app is open or the screen is locked, subject to OS restrictions.

The service starts GPS collection only after a live HTTPS policy request confirms
the authenticated student/tenant and active student consent, plus at least one
active linked guardian grant when guardian links exist. The effective deadline
cannot exceed either the guardian/student grant or one hour from starting.
Authorization is checked every 30 seconds, and every upload independently passes
the backend's current consent and RBAC checks. Policy responses and native
requests explicitly disable caching.

A native session generation invalidates pending permission callbacks and staged
service starts on stop, logout, token/scope change or service shutdown. A delayed
permission result cannot restart tracking using the previous session. A stale
service cancellation cannot invalidate a newer generation.

Coordinates must be finite, in range, no older than 30 seconds before upload and no less accurate
than 1,000 metres. Uploads are throttled to at most one every 30 seconds. The API
origin is pinned in generated resources, must use HTTPS, and cannot contain
credentials, paths, query parameters or fragments. Redirects are rejected.

Tracking stops on explicit stop/revocation, sign-out, scope/token changes, app
task removal, session/consent expiry, denied authorization, failed network checks,
disabled permissions/notifications/location services or inability to obtain an
initial fix. The service is non-sticky, has no boot receiver and keeps its token
only in memory. It stores no coordinate queue on disk and does not replay
locations offline. It does not silently refresh tokens or restart after reboot.

The Android manifest declares a private `location` foreground service, foreground
service permissions and backup disabled. It does not request always-on background
location permission; starting is restricted to a visible activity. The build
helper applies these settings idempotently and rejects insecure API origins.

Background sharing is available for Android students. Browsers retain one-time
sharing. An iOS background service and background vehicle-controller service are
outside the implemented Android student service; their implementation/acceptance
must not be inferred from these results. The existing vehicle controller still
uses its foreground tracking workflow.

## Verification evidence

| Check | Evidence |
|---|---|
| Web unit tests | 20 passed, including native bridge consent/identity checks and table semantics |
| Full backend regression | 613 passed, one PostgreSQL-only skip; `artifacts/mobile-backend-full.xml` |
| PostgreSQL regression | 614 passed, 0 failed, 0 skipped; `artifacts/mobile-postgres-final.xml` |
| Final consent lifetime/cache checks | Passed; `artifacts/mobile-tracking-consent-final.xml` |
| Native deterministic tracking rules | 31 checks passed with the real JDK against the production `TrackingRules` class, including pending-session invalidation |
| Manifest/configuration and backup tests | 5 passed; HTTPS validation, private service, permission and backup configuration included |
| Production web/native web build | Passed |
| Android compilation | Debug assembly passed; first build completed all 309 tasks |
| Android application lint | 0 errors, 17 template/dependency warnings; no application suppression added; upstream Capacitor baseline remained unchanged |
| Browser workflows/layouts | 35 passed, 0 failed, 0 skipped; `artifacts/mobile-browser-final.xml` |

Intermediate browser reports preserve selector mistakes and the detected colour
picker sizing regression. The selectors and sizing were corrected; no assertion
was removed or threshold weakened. Final reports and the verification summary
are authoritative.

Android compilation uses an isolated generated Capacitor project at
`.backups/mobile-native-build`. Its HTTPS loopback API origin is a compilation
fixture, not a handset-ready deployment. APK package metadata, service flags,
signature and source hashes are recorded with acceptance evidence. The original
`artifacts/gaint-academy-debug.apk` remains unchanged.

## Repeat verification

Install the pinned backend/web/native dependencies and Playwright Chromium. Use
the configured Python executable with `npm run test:e2e` in `web`; the suite uses
disposable local API/database fixtures. Run backend pytest for the consent and
RBAC checks, and `python -m unittest discover -s scripts/tests -v` for build-helper
checks.

Native deterministic checks require a JDK:

```powershell
javac -d .backups/tracking-rule-tests native-poc/android/TrackingRules.java scripts/tests/java/TrackingRulesTest.java
java -cp .backups/tracking-rule-tests com.gaint.academy.TrackingRulesTest
```

Build the app using the existing native build script with an authorized,
handset-reachable HTTPS API origin. The script copies the real Java service and
plugin, pins the API resource and applies the manifest configuration.

## Required device acceptance

These gates remain open until a physical Android device and approved HTTPS test
API are available. Compilation, browser emulation and deterministic JVM checks do
not establish sensor, screen-off or OEM battery behavior.

1. Verify explicit consent and deny approximate/fine location and notification
   permissions in turn; confirm no collection before authorization.
2. Grant student/guardian consent, start in the visible app, lock the screen and
   switch apps. Observe authorized fresh updates and the ongoing notification.
3. Test approximate-only permission, GPS disabled, no fix, offline transitions,
   TLS failure and API rejection. Confirm stopping and no offline replay.
4. Revoke guardian consent from another authorized session. Verify rejected
   uploads and service shutdown at the next live check.
5. Exercise notification Stop/dismiss, in-app Stop/revoke, logout, tenant/campus
   switching, token refresh/expiry, task removal, OS force-stop and reboot.
   Confirm no automatic restart or token/coordinate persistence.
6. Verify the shortened consent deadline and one-hour cap, battery saver/Doze,
   permission removal, notification-channel disabling and supported Android/OEM
   versions. Record timing and battery observations.
7. Complete each institution's module workflows, native file handling, payment
   returns and provider delivery with named role representatives. Representative
   browser flows do not replace this device/UAT evidence.
