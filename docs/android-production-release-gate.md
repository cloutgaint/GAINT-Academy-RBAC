# GAINT Academy Android release gate

Status: NOT APPROVED FOR PRODUCTION.

Authoritative metadata: native-app/release.json (2.0.0, code 20000). Increase versionCode before each Play upload; check existing Play Console version first. Do not assume this code is unused. Public account-deletion guidance is available outside the app at `https://<API_DOMAIN>/account-deletion`; the mobile-only production proxy serves this route alongside the API. Users submit requests through their respective institution. No global deletion email or contact URL is published.

## Build
Use Node 22, Java 21 and installed Android SDK. Run scripts/phase03-05-native.sh with RELEASE_ANDROID=1, VITE_API_URL and GAINT_RELEASE_API_APPROVED set to the same explicitly approved HTTPS origin. Optional signing requires all four GAINT_KEYSTORE, GAINT_KEYSTORE_PASSWORD, GAINT_KEY_ALIAS, GAINT_KEY_PASSWORD environment variables, provided through an authorized secret store. Never commit credentials. Without them outputs are unsigned candidates. Verify APK signature with apksigner and bundle signature with jarsigner before distribution. Do not upload to Play without approval.

## Privacy and Play Data Safety review
Inventory actual collection, retention, sharing and deletion for account identifiers, student records, attendance, financial transactions, documents, device tokens and location. Confirm Firebase, Razorpay and maps provider processing. Publish approved privacy policy and in-app disclosures before collection. Location tracking uses a visible foreground service and explicit consent; review merged manifest and Play declarations, including whether background location permission is actually requested. Explain student safety purpose, duration, recipients and stop controls. Review children's data and guardian consent. Verify account creation and deletion applicability; if applicable provide in-app and web deletion request routes and disclose lawful retention. Do not submit unverified Data Safety answers.

## UAT and release gates
- Eight roles, tenant switching, all authorized module CRUD and restricted routes.
- English, Telugu, Hindi and supported screen sizes.
- Physical Android: biometric, GPS with screen locked, camera, QR, files, printing, offline restart, synchronization, notifications, test payments.
- Complete backend/frontend regression, coverage, dependency and secret scans, Android lint and release build tests.
- Verify app icon, splash, permission denial, startup, rotation, memory, ANR and process recovery.
- Obtain institution sign-off, privacy approval, approved API origin, signing authorization and Play approval.

## Release notes (candidate)
Native session restoration, background attendance sync, document handling, location tracking, notifications, payment reconciliation and mobile parity improvements. These are candidate changes, not a statement of complete verification. Previous debug compilation passed at 12f14da; later backend regression reported failure. Latest lint, release build, device and UAT evidence remain required.


## Phase 9 execution evidence (10 December 2026)
- The original main commit 0487277 had Android native run 48499226715 fail during Gradle classpath dependency resolution, before Java compilation. Maven Central returned HTTP 429 for org.jetbrains.kotlin:kotlin-stdlib:2.2.0; this is a remote dependency rate limit, not evidence of a Java compile defect. A later native run must establish full compilation, lint, unit test and release outputs.
- Backend acceptance run 48499226590 reported a failed backend regression step; detailed logs and test counts must be reviewed before a fix can be classified verified. The workflow must not be cancelled to conceal the failure.
- The in-app account deletion request requires current-password verification and exact user confirmation, disables access pending an auditable institution retention review, and does not promise automatic deletion of regulated records. The public `/account-deletion` page directs users to their respective institution; each institution must publish its own applicable support process and retention decisions.
- Docker Compose starts separate transport-retention (one-minute loop) and account-erasure-retention (hourly loop) workers alongside the backend. Production deployments must configure their equivalent worker processes.
- CI workflow concurrency is configured not to cancel active test runs when additional commits arrive. CI success, physical hardware trials, signed releases, privacy/legal approval and institution UAT remain mandatory gates.
- This document is a candidate readiness ledger only. No signed APK/AAB, publish approval, full regression pass, mobile hardware sign-off or production readiness is asserted.
