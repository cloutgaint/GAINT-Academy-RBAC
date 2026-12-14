# Mobile parity implementation tracker

## Latest Capacitor catalogue batch ? 2026-12-07

User-approved target: Capacitor shared React UI; legacy Expo retained unchanged.
The user explicitly authorized missing catalogue workflows, superseding the
previous no-new-modules/APIs/tables restriction for this batch. Added real scoped
resource/webinar/video/gallery/survey/activity/forum/question-bank/news/circular,
mailing-group and birthday workflows, plus real student/campus-staff directories.
Native ZIP sharing and selected-document printing replace remaining browser-only
export paths. Draft attachment removal checks ownership and optimistic version;
image MIME must match decoded content. Future birth dates are rejected.

Verification: web 102/102 unit tests and production build passed; legacy mobile
6/6 tests and build/backup helpers 5/5 passed. Backend full run: 729 passed, one
private-draft 404-vs-403 test expectation failed and one PostgreSQL-only skip.
The corrected attachment expectations and strict MIME checks passed 2/2 targeted
retests. Independent RBAC/directory retest passed 610/610. New gallery/directory
browser retests passed 2/2, in addition to earlier 8/8 catalogue/native browser
cases. PostgreSQL new-workflow/concurrency acceptance passed 20/20; the disposable
cluster was stopped and its temporary password file removed. Full browser
regression passed 45/45 (all eight roles / seven screen sizes), plus the two
additional gallery/directory cases: 47 unique browser cases. The full backend
run plus corrected retests verifies 731 unique cases across SQLite/PostgreSQL. Backend direct and complete isolated-environment audits, web/native
production dependency audits: zero known advisories. Local synthetic load:
400 requests, eight roles, zero assertion failures; indexed queries and
content-verified SQLite backup/restore passed. Android native document/print
plugin compiled against actual SDK/dependency classes with Java 21 target.

Acceptance remains OPEN. See [catalogue matrix and requirements](docs/mobile-catalogue-acceptance.md)
and [verification report](docs/TESTING-REPORT.md). Physical Android/iOS, provider
settlement/delivery, signing/store packages, institution UAT, full domain
translations, biometric login, dedicated hall tickets, annual birthday scheduling,
and representative PostgreSQL production load/restore remain requirements.
CLI repository push returned 403 for Umar-Md; remote CI cannot be claimed green.
No deployed server/database was modified. Earlier entries below are historical.


Target: Capacitor shared web frontend; legacy Expo retained unchanged.
Verified 2026-12-07; no deployment. Local browser, session and export results below
do not replace physical-device acceptance.

| Requirement | Status | Evidence / next action |
|---|---|---|
| M01 module parity | Expanded functionality verified; institution/device parity pending | 35-test browser suite passed: all eight roles, every authorized module's API loads, eight real role workflows and merged-table keyboard checks |
| M02 institution/campus isolation | API isolation verified; device scope switching pending | PostgreSQL 611-test suite and 24 role/institution cases passed; device remount/cache behavior still needs acceptance |
| M03 mobile forms and responsiveness | Implemented and browser verified; device acceptance pending | Seven viewport sizes, constrained fields, 16px form text, touch targets, merged-table scrolling, updated table labels and guarded profile submission verified |
| M04 native payments | Implemented – Testing Pending | Android SDK bridge and server confirmation; Gradle build and real checkout not verified |
| M05 background tracking | Android student and continuous bus source implemented; latest device/native acceptance pending | Bus operator/vehicle policy, four-hour bound, paused-network reauthorization and fresh-only uploads added. Earlier student APK compiled; latest native changes handed to terminal checks. 33 tracking-rule checks passed. iOS remains open |
| M06 camera QR downloads | Android source implemented; physical acceptance pending | Google scanner → Camera/bundled ML Kit → local jsQR fallback; native private document/PDF viewing, scoped cache cleanup and stale-session checks wired across modules. 41 web unit tests and build passed; latest APK/device checks handed off |
| M07 push and deep links | Android source implemented; provider/device acceptance pending | Scoped inbox actions, cold-start routing, token rotation, Keystore persistence/revocation and Firebase build configuration; actual FCM receipt and iOS remain open |
| M08 offline sync | Attendance workflow and foreground auto-sync implemented; API/device acceptance pending | Scoped encrypted pending marks, baseline conflicts, atomic replay receipts and reconnect/resume/30-second retries added. 78 unit tests/build passed; seven API/two browser cases, cold-start boundary, native and institution acceptance remain open |
| M09 languages | Common navigation verified; domain review pending | English/Telugu/Hindi navigation unit test passed; full copy review remains open |
| M10 security | Automated checks passed; independent/device assessment pending | Web 20 tests; backend SQLite 613 pass + 1 PostgreSQL-only skip; PostgreSQL 614/614. Live consent expiry/no-store, route/RBAC and pending-start invalidation verified; prior dependency audits retained |
| M11 performance | Local API/database baseline verified; device profiling pending | SQLite/PostgreSQL concurrency and query-plan baselines recorded; device memory/startup/offline budgets remain open |
| M12 E2E | Browser regression and Android compilation verified; device acceptance pending | 35/35 browser tests; Android debug assembly and application lint passed (0 errors, 17 template/dependency warnings). No attached ADB device; screen-off/OEM behavior remains open |
| M13 release | Blocked | Signing approval and device acceptance |

Resume from [Phase 22–23 acceptance](docs/phase22-23-acceptance.md).
Mobile follow-up details: [functionality, layouts and background GPS](docs/mobile-parity-background-acceptance.md),
with final results in `artifacts/mobile-final-summary.json`.
Latest bus/QR/download additions and exact terminal commands:
[implementation and test handoff](docs/mobile-bus-qr-downloads.md).
The earlier `mobile-final-summary.json` records the student/layout baseline;
`mobile-fast-implementation-summary.json` records the latest quick checks.
Keep provider checkout/delivery, physical hardware, native builds/signing and
institution UAT open. Navigation checks alone do not establish feature parity.

Latest push/offline follow-up: [implementation, verified results and terminal commands](docs/mobile-push-offline-acceptance.md). 65 web unit tests and build passed; native/API/provider/device/iOS acceptance remains open.

Offline attendance follow-up (2026-12-07): explicit pending records, authenticated server-baseline conflict checks, replay receipts and reconnect/resume/periodic synchronization implemented. 78 unit tests and build passed; seven API and two browser cases await Python 3.12, plus native/institution acceptance. [Results and commands](docs/offline-attendance-acceptance.md).

2026-12-07: Attendance conflict review now queries the scoped server record for the exact student/day and requires explicit reviewed submission or keeping the server record. Attendance UI translations expanded in English/Telugu/Hindi. Runtime regression and full domain translations remain pending; no device acceptance claimed.

Latest existing-functionality regression (2026-12-07): all 37 unique browser cases verified through full regression plus targeted attendance/cleanup retest; 98 web and 6 mobile unit tests, 666 SQLite backend plus the PostgreSQL-only concurrency case, 33 native rules and five helpers passed. API/runtime blockers in earlier snapshots are superseded for these executed cases. Full 32-area native/institution acceptance and signed releases remain open. GitHub push is blocked by 403 for Umar-Md; iOS runner was not acquired, and its existing job was changed to supported macOS 15 Intel pending remote execution. See [latest report](docs/TESTING-REPORT.md).
