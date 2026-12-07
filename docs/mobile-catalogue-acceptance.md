# Capacitor catalogue implementation and acceptance ? 2026-12-07

Target: Capacitor (`native-app`, native bridges in `native-poc`) sharing `web`.
The user selected this target over completing the larger legacy Expo gap, and
explicitly authorized building the missing catalogue workflows, including new
APIs and additive tables. Expo remains unchanged. No deployed server or database
was modified. Local implementation is not production release approval.

## Catalogue audit

The following maps all 32 enterprise areas in `docs/MODULES.md` to actual
workspaces. A workspace being present does not certify every business scenario,
institution, translation or device. New community records are stored in five
additive tables; `community-schema-postgresql.sql` is review-only schema output.
Existing installations create missing tables through the existing startup schema
mechanism; coordinate backup, schema review and deployment separately.

| # | Catalogue area | Actual implementation / remaining qualification |
|---|---|---|
| 1 | Students profiles | `StudentDirectory` + scoped profile API; contact editing, guardian scope, teacher privacy; account provisioning remains Users & Roles |
| 2 | Staff profiles | Existing HR workspace; scoped Campus Staff directory now reads real users |
| 3 | Fees | Existing Finance / FinanceLedger; real gateway settlement acceptance pending |
| 4 | Transport | Existing Transport; native continuous bus tracking source; hardware acceptance pending |
| 5 | Certificates | IdentityDocuments; real PDFs and bulk ZIP now use native sharing |
| 6 | Results | AcademicResults / published academic workflows |
| 7 | Attendance | Existing academic attendance, encrypted queue and guarded replay; OS background/cold-start behavior still needs acceptance |
| 8 | Progress reports | ReportCards; scoped native print and existing PDF export |
| 9 | Timetable | Existing Academic / timetable workflows |
| 10 | Homework | Existing AcademicItems / assignment workflows |
| 11 | Courses | Existing academic groups and subjects; institution curriculum UAT pending |
| 12 | Examinations | Existing academic exams, marks and publication |
| 13 | MIS | Existing analytics/reports and scoped exports |
| 14 | K-Links | NEW typed draft/edit/publish/archive resources and safe external browser |
| 15 | Teacher notes | Existing teacher-note workflows |
| 16 | Webinars | NEW timed sessions, capacity registration, withdrawal and protected join URL; meeting service supplied externally |
| 17 | Campus Tube | NEW validated MP4 uploads or approved HTTPS resources; media viewing and download |
| 18 | Data reports | Existing scoped CSV/PDF report generation |
| 19 | Anecdotal comments | Existing teacher-note functionality; specialized institution rubric UAT pending |
| 20 | Campus News | NEW scoped publication and scanned image/PDF attachments |
| 21 | E-Circulars | NEW scoped publications, attachments and persisted acknowledgement |
| 22 | Feedback | NEW identified surveys; responses private to organizers/admin; no anonymity claim |
| 23 | Student health | Existing scoped health-record workflows |
| 24 | Extra curricular | NEW capacity-limited registration/withdrawal; persistent participation |
| 25 | Photo gallery | NEW validated images, preview/download and draft attachment removal |
| 26 | Events | Existing events calendar and academic workflows |
| 27 | Mailing groups | NEW saved eligible recipients; live scope rechecked when using existing inbox/provider queue |
| 28 | Birthdays | NEW explicit send-today action, actual inbox delivery, duplicate protection; annual automatic scheduling is not implemented |
| 29 | Dashboards | Existing eight role dashboards |
| 30 | Past-year questions | NEW subject/year question sets, practice scoring; answer keys hidden from learners |
| 31 | Grievances | Existing grievance workflows |
| 32 | Discussion forum | NEW scoped threads, replies, same-thread parenting and authorized moderation |

## Security and operational behavior

Community access checks tenant, campus, academic allocation and per-page
permissions. Revoked allocations remove author access too. Auditors cannot
participate. Draft mutations and publication use optimistic versions;
registrations use atomic capacity updates. Survey responses are private.
Attachment content/type/size/quota checks run before persistence; ClamAV is
required by default and scanner failure returns 503. Do not disable scanning in
production. Unit tests explicitly disable it only for valid-upload test fixtures.
Files require authenticated scoped download and return no-store/nosniff headers.

Resource links use public HTTPS and the official Capacitor Browser plugin;
a missing plugin fails closed. `native-app/package-lock.json` now includes that
plugin, so regenerate/sync the native build before handset validation. App bearer
tokens are never supplied to an external browser. Print bridges accept bounded
plain text plus a validated local PNG; they do not load arbitrary web content.
Session invalidation cancels native print state and clears private document state.
Print-dialog acceptance does not prove a physical print completed.

## Evidence and pending gates

Final full browser regression: 45 passed, zero failed/skipped; two additional
gallery/directory cases passed separately (47 unique cases). All eight roles
passed page layout/accessibility across seven screen sizes. PostgreSQL acceptance
passed 20/20 and its disposable cluster was stopped. Backend full run plus
corrected retests verifies 731 unique cases across SQLite/PostgreSQL. Web units
passed 102/102 and the production build passed. Detailed counts, historical
failures and artifacts are maintained in `TESTING-REPORT.md` and the root trackers. Targeted catalogue/native browser tests passed 8/8 before the final full
regression. Backend security/directory retest passed 610/610 after correcting the
independent expected-operation registry. Earlier failed-run XML is retained as
history; only later results can close those failures.

The complete 32-area mapping is an implementation inventory, not exhaustive UAT.
Still required: School/College/University stakeholder sign-off; complete business
scenario and domain-copy translations; physical Android/iOS GPS/QR/camera,
notifications/deep links, printing, media/downloads, payment and reconnect tests;
provider credentials and delivery/settlement; signed APK/AAB/IPA and store review.
Biometric login, dedicated hall-ticket workflows and automatic annual birthday
scheduling are not implemented by this batch. Existing offline attendance covers
foreground reconnect/resume/retry, not guaranteed OS background execution or
unauthenticated cold start. DPDP organizational/legal readiness is not certified
by code tests. Full new-schema PostgreSQL load/concurrency/restore acceptance
remains required; earlier baseline performance/restore evidence remains historical.

Remote CI submission is blocked by repository write authorization (CLI push dry
run returned HTTP 403 for Umar-Md). Do not bypass this using another identity.
The prior iOS job failed to acquire a hosted runner; no compiler failure log was
available. The baseline workflow now selects macOS 15 Intel; an actual successful
remote build is still required. Windows cannot validate Xcode/IPA builds.

## Repeat local checks

From the repository root (PowerShell), with Python 3.12 and dependencies installed:

```powershell
$python = '.backups/phase1-python312/python.exe'
& $python -m pytest -q backend/tests --junitxml=artifacts/catalogue-backend-final.xml
npm.cmd --prefix web test
npm.cmd --prefix web run build
$env:PYTHON = (Resolve-Path $python).Path
$env:PLAYWRIGHT_JUNIT_OUTPUT_FILE = "$PWD/artifacts/catalogue-browser-full.xml"
npm.cmd --prefix web run test:e2e -- --reporter=list,junit
```

Native build with an approved API endpoint and JDK 21 (build only; no deployment):

```powershell
./scripts/mobile-native-check.ps1 -ApiOrigin 'https://YOUR-APPROVED-API-ORIGIN' -Python $python -JavaHome $env:JAVA_HOME
```

Supply the real Firebase configuration with `-GoogleServicesJson` for push-enabled
build acceptance. Signing secrets belong outside version control.
