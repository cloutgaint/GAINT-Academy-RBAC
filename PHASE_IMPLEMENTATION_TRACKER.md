# GAINT Academy phase tracker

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


Status date: 2026-12-07. `Implemented` means source/workflow exists; external gates require infrastructure, hardware, legal, UAT or management evidence.

| Phase | Scope | Status |
|---:|---|---|
| 00 | Audit and backup | Implemented; database restore acceptance external |
| 01 | Development environment | Implemented; device/runtime acceptance external |
| 02 | Mobile architecture | Capacitor finalized; iOS verification pending |
| 03 | Mobile foundation | Android/Capacitor/API/native structure implemented |
| 04 | Authentication/security | Implemented including MFA, refresh and secure native session |
| 05–07 | Native, institution, tenancy, permissions | Implemented; deployment acceptance documented |
| 08–11 | Admin, Teacher, Student, Parent | Implemented; institution UAT external |
| 12 | Accounts/finance | Implemented including fees, partials, adjustments, refunds, reconciliation and PDFs |
| 13 | HR | Implemented including masters, attendance, payroll, recruitment, performance and reports |
| 14 | Campus | Workflows implemented; physical tracking/campus UAT external |
| 15 | Auditor/compliance | Implemented including evidence, findings, PDF and tamper-evident seals |
| 16 | Communication | Implemented; live-provider delivery acceptance external |
| 17–19 | Safety/identity/payments | Implemented; provider/device acceptance external |
| 20 | Offline/sync/languages | Implemented; reviewed domain translations/device acceptance external |
| 21 | Debug APK | Verified build/package; physical-device acceptance external |
| 22–23 | E2E/security/performance/UAT | Local regression verified: browser 35/35; SQLite 613 pass + 1 PostgreSQL-only skip; PostgreSQL 614/614; institution/role matrix retained. Mobile functionality/layouts expanded; Android student background service compiled/linted and 31 native safety checks passed. Prior dependency remediation, load and content-verified restores retained. Production workload/SLOs, independent assessment, DPDP evidence, providers, physical devices/iOS background and institution UAT remain open |
| 24 | Signed APK/AAB | Workflow/version/listing/privacy prepared; blocked by approved API, organization keystore and approval |
| 25 | Documentation/handover | Package implemented; formal acceptance signatures external |

External gates must not be represented as production-approved until signed evidence is attached.

Phase 22–23 evidence: [acceptance record](docs/phase22-23-acceptance.md),
[remaining requirements](docs/phase23-external-acceptance.md), and machine-readable
reports under `artifacts/phase23-*`. Overall acceptance is not complete.

Latest mobile bus/QR/native-download source changes and quick checks are in
[the terminal testing handoff](docs/mobile-bus-qr-downloads.md). Latest full API,
APK and browser regression are pending user execution; the earlier full results
above must not be applied to later source changes.

Latest M07/M08 follow-up: Android push/deep-link lifecycle and scoped offline/Keystore source implemented; 65 web unit tests and build passed. Full native compilation, new backend provider test, actual FCM receipt, physical Keystore validation and iOS remain pending. See [acceptance handoff](docs/mobile-push-offline-acceptance.md); Phase 22-23 is not complete.

Offline attendance: source implementation and 78 unit tests/build verified; seven API and two browser acceptance cases pending Python 3.12. Foreground sync, native/institution UAT and schema rollout review remain open. Resume with [offline attendance handoff](docs/offline-attendance-acceptance.md). No deployment.

## Current four-phase correction plan: 2026-12-07

| Phase | Verified progress | Remaining gate |
|---|---|---|
| 1: confirmed defects/regression | Bulk test-contract, selector and Windows cleanup corrections; 98 web, 6 mobile, 666 SQLite backend plus 1 PostgreSQL-only test, 37 unique browser cases after targeted retest, 33 native rule checks and 5 helpers; build/performance/restore passed | GitHub 403 prevents submitting corrections to CI; updated iOS Intel runner requires remote execution |
| 2: 32 existing mobile areas | All eight roles and authorized pages across seven viewports, navigation, selected real workflows and institution API matrix verified | Full module-wise operations/translations/device parity, agreed performance and institution UAT |
| 3: native validation | Existing native rule/JavaScript checks pass; iOS runner acquisition failure diagnosed and configuration corrected | Current APK/simulator builds, physical GPS/QR/camera/payments/push/documents and provider access |
| 4: release | External requirements recorded; no deployment | Signing identities, signed APK/AAB/IPA, device/UAT approval and store accounts |

No new application functionality, module, page, API or table was added in this correction batch. Full results and retained failure/retest history: [testing report](docs/TESTING-REPORT.md) and `artifacts/phase1-summary.json`.
