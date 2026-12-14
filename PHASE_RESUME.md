# Resume Phase 22–23 acceptance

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


Latest Phase 1 batch (2026-12-07): local backend 666 passed + one SQLite PostgreSQL-only skip, with that case separately passed on isolated PostgreSQL; web 98, mobile 6, native tracking 33, helpers 5 and web build passed. Browser: 35 full-run passes plus two corrected attendance cases passed on targeted retest; all 37 unique cases verified, no unresolved browser failures. Windows teardown was corrected and retested. Local performance/content-verified restore passed. No application features, APIs, tables or deployed server changes.

Remote CI submission remains blocked: Git push dry run returns 403 for Umar-Md. The prior iOS failure was hosted arm64 runner acquisition, not compiler output; the existing workflow now selects supported macOS 15 Intel. Restore repository write access and run CI on the bulk correction commit. Complete native builds, hardware/provider acceptance, signing and institution UAT remain open. Latest details: docs/TESTING-REPORT.md and artifacts/phase1-summary.json. Older pending-runtime/test notes below are historical snapshots.


Latest mobile implementation (2026-12-07): Android continuous bus tracking with
live operator/vehicle policy and network pause/resume; native QR + camera/ML Kit
and local jsQR fallback; private native PDF/document/media viewing and session
cleanup are implemented. Latest quick checks: 41 web unit tests, production web
build, 33 JVM rule checks and 5 Python build-helper tests passed. Long checks were
handed to the user at their request; use docs/mobile-bus-qr-downloads.md and
scripts/mobile-native-check.ps1. The old temporary Python 3.12/JDK 21 runtimes are
unavailable. Prior APK/browser/backend reports below are baseline evidence,
not verification of these latest bus/QR/download additions. Stay on main; no deployment.

Verified 2026-12-06 on main without modifying the deployed server. Do not restart
completed work unless source/dependencies/configuration change or new evidence
requires retesting. Final reports: browser 26 passed; SQLite 610 passed with one
PostgreSQL-only skip; PostgreSQL 611 passed with no skips. The 24-case role and
institution matrix is included in final backend totals. Web 14 and mobile 3 unit
tests passed; web build and both Expo Hermes exports passed. Backend vulnerable
pins were remediated and audited with no known vulnerabilities; all three npm
audits passed. Local SQLite/PostgreSQL load/query baselines and 85-table
content-verified restores passed. The isolated PostgreSQL cluster was stopped.

Continue the genuine open requirements in docs/phase23-external-acceptance.md:
representative load/SLOs and migration review, provider credentials and live
receipts, native builds/hardware/signing, independent assessment, privacy request
and retention governance/evidence, and signed UAT for all eight roles in School,
College and University. Read docs/phase22-23-acceptance.md and final.xml artifacts;
intermediate failing reports are remediation history, not final status. Stay on
main, preserve concurrent changes, and do not deploy. Overall acceptance remains
open until those requirements are implemented and evidenced.

Push/offline follow-up (2026-12-07): 65 web unit tests and build passed. Android push lifecycle, authenticated inbox deep links, scoped offline replay and Keystore encryption source added. Native/API/provider/iOS acceptance stays open; resume with docs/mobile-push-offline-acceptance.md commands. No deployment.

Offline attendance: source implementation and 78 unit tests/build verified; seven API and two browser acceptance cases pending Python 3.12. Foreground sync, native/institution UAT and schema rollout review remain open. Resume with [offline attendance handoff](docs/offline-attendance-acceptance.md). No deployment.
