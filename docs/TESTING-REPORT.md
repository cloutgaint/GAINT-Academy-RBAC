# Verification and testing report

## Latest offline attendance follow-up: 2026-12-07

78 web unit tests passed (0 failed, 0 skipped), including 13 new scheduler/queue cases. Production build, three Python source syntax checks and browser test syntax passed. Seven real API and two real browser acceptance cases were added but remain unexecuted because Python 3.12 is unavailable. Physical-device, institution UAT and schema rollout review stay open. [Evidence, boundaries and commands](offline-attendance-acceptance.md). Earlier totals remain historical snapshots.


## Latest push/offline follow-up: 2026-12-07

65 web unit tests passed (0 failed, 0 skipped), including 24 new push/offline cases; production build, two Python syntax parses and PowerShell parsing passed. A focused Java compile failed to resolve the prior download plugin dependency; full APK/lint is pending. New backend provider-adapter test awaits Python 3.12. FCM/device/Keystore and iOS acceptance remain open. See [results and commands](mobile-push-offline-acceptance.md). Earlier totals below are historical snapshots.


## Latest bus/QR/download implementation handoff

Latest quick checks passed: **41 web unit tests**, production web build,
**33 JVM tracking-rule checks**, **5 Python helper/backup tests**, and PowerShell
syntax checks. The latest native bus/download integration and backend bus API
test still require the user-run commands in
[mobile test handoff](mobile-bus-qr-downloads.md). The old temporary Python 3.12
and JDK 21 runtimes are unavailable; no new API/native compilation pass is claimed.
Earlier full regression and APK results below are preserved snapshots.

## Mobile follow-up: 2026-12-07

Final browser regression: **35 passed, 0 failed, 0 skipped**. Web unit tests:
**20 passed**. Backend regression: **613 passed with one PostgreSQL-only skip**
on SQLite; **614 passed with no skips** on a separate local PostgreSQL 17 cluster.
The cluster was stopped and its temporary password removed after testing.

The Android student background service and plugin compiled successfully in a
debug APK. Final application lint passed with **0 errors and 17 template/dependency
warnings**; no application lint suppression was introduced. **31 native safety
rule checks** and **5 Python build-helper/backup tests** passed. Signature,
private foreground-service declarations, manifest backup settings, dex contents,
source hashes and bundled web assets were verified. No physical ADB device is
attached. The compiled APK uses an isolated loopback HTTPS fixture and is not a
handset deployment. The original versioned APK remains unchanged.

See [mobile acceptance](mobile-parity-background-acceptance.md) and
`artifacts/mobile-final-summary.json`. iOS background implementation,
screen-off/OEM/permission behavior, full institution/device parity and provider
acceptance remain open. Earlier records below are dated verification snapshots.

## Phase 22–23 verification: 2026-12-06

| Check | Final local result |
|---|---|
| Browser regression, security-patched backend | 26 passed, 0 failed, 0 skipped |
| SQLite backend | 610 passed, 0 failed; 1 PostgreSQL-only skip covered by the PostgreSQL run |
| PostgreSQL 17 backend | 611 passed, 0 failed, 0 skipped, including concurrent timetable validation |
| Institution/role isolation | 24 passing School/College/University × eight-role API cases, included in backend totals |
| Web/mobile unit tests | 14 / 3 passed |
| Web production build | Passed |
| Android/iOS Hermes exports | Both passed; native execution remains unverified |
| Backend dependency remediation | Updated affected pins; patched inventory has 0 known vulnerabilities |
| Web/mobile/Capacitor npm audit | 0 vulnerabilities in each lockfile |
| Backup verifier tests | 3 passed, including same-count content corruption and actual SQLite restore |
| SQLite/PostgreSQL local load | Each: 400 requests, concurrency 8, 0 assertion failures; 10,000 synthetic rows and indexed plans |
| PostgreSQL restore | 85 tables; columns, constraints, indexes, counts and content hashes matched |
| SQLite restore | 85 tables; integrity/schema/counts/content hashes matched |
| Android existing artifact | Hash/package/SDK metadata matched; no attached ADB device |

Evidence: `artifacts/phase23-backend-final.xml`, `phase23-postgres-final.xml`,
`phase23-browser-patched.xml`, dependency audit inventories, baseline JSON and
native metadata under `artifacts/`. Earlier failing reports record corrected
harness issues; final reports above are authoritative.

See [acceptance record](phase22-23-acceptance.md) and
[open requirements](phase23-external-acceptance.md). These are local fixture and
engineering results, not production performance, legal or institution approval.

| Check | Most recent result in this workspace |
|---|---|
| React production build | Passed |
| Web unit tests | Passed: 6 suites covering sessions, secure persistence, native tools, language and responsive helpers |
| Python source compilation | Passed for `backend/app` |
| Native dependency audit | Passed: 0 reported vulnerabilities |
| Capacitor Doctor | Passed for Android, Capacitor 8.6.3 |
| Android debug compilation | Passed: 309 Gradle tasks, API 24 minimum/API 36 target |
| Android release APK/AAB compilation | Passed: 419 Gradle tasks with lint-vital checks; validation outputs used generated non-production signing only |
| Debug signature | Passed using APK Signature Scheme v2 |
| Package/permissions | Passed: `com.gaint.academy`; internet, camera, location and notifications |

Versioned debug artifact: `artifacts/gaint-academy-debug.apk`, SHA-256 `886fcb74908645c91bd577796dde49a354109473d400a06b8382541408e6d37e`.

The repeatable consolidated regression command is `bash scripts/phase22-23-acceptance.sh`.

## External evidence required before production

- Approved staging/release configuration validation beyond local fixture regression.
- Production-representative PostgreSQL migrations, workload/SLOs and recovery RPO/RTO evidence; local concurrency and restores have passed.
- Physical Android matrix covering eight roles, session lifecycle, camera, GPS, QR, push, payments and offline transitions.
- Independent security assessment and privacy/legal review.
- School, College and University UAT with named approvers.
- Signed APK/AAB verification with the organization upload key.
- Play internal test/pre-launch report and management approval.

Any absent mandatory evidence blocks production publication.
