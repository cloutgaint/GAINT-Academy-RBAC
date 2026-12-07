# Resume Phase 22–23 acceptance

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
