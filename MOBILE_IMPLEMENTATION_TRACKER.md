# Mobile parity implementation tracker

Target: Capacitor shared web frontend; legacy Expo retained unchanged.
Verified 2026-12-06; no deployment. Local browser, session and export results below
do not replace physical-device acceptance.

| Requirement | Status | Evidence / next action |
|---|---|---|
| M01 module parity | Browser navigation verified; full device parity pending | Full 26-test browser suite passed, including all eight roles and responsive/accessibility checks |
| M02 institution/campus isolation | API isolation verified; device scope switching pending | PostgreSQL 611-test suite and 24 role/institution cases passed; device remount/cache behavior still needs acceptance |
| M03 mobile forms and responsiveness | Partially Implemented | Audit every module on Android |
| M04 native payments | Implemented – Testing Pending | Android SDK bridge and server confirmation; Gradle build and real checkout not verified |
| M05 background tracking | Partially Implemented | Android lifecycle and consent |
| M06 camera QR downloads | Partially Implemented | Native QR fallback and file handling |
| M07 push and deep links | Partially Implemented | Provider/device acceptance |
| M08 offline sync | Source implemented; device acceptance pending | Encrypted scoped cache, limited replay queue and conflict UI exist in web/src/offline.js; physical transition/replay checks remain open |
| M09 languages | Common navigation verified; domain review pending | English/Telugu/Hindi navigation unit test passed; full copy review remains open |
| M10 security | Automated checks passed; independent/device assessment pending | Web 14 tests, Expo session 3 tests; backend and npm audits report no known vulnerabilities |
| M11 performance | Local API/database baseline verified; device profiling pending | SQLite/PostgreSQL concurrency and query-plan baselines recorded; device memory/startup/offline budgets remain open |
| M12 E2E | Browser regression verified; native acceptance pending | 26/26 browser tests passed; Android/iOS Hermes exports passed; ADB has no attached device |
| M13 release | Blocked | Signing approval and device acceptance |

Resume from [Phase 22–23 acceptance](docs/phase22-23-acceptance.md).
Keep provider checkout/delivery, physical hardware, native builds/signing and
institution UAT open. Navigation checks alone do not establish feature parity.
