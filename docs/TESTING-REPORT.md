# Verification and testing report

## Latest Capacitor catalogue and native-document batch ? 2026-12-07

Current implementation target: Capacitor. The user approved adding missing
catalogue workflows, including APIs and additive tables; Expo is unchanged.
See [32-area inventory and limitations](mobile-catalogue-acceptance.md).
No deployed server/database was modified. Acceptance remains open.

| Check | Passed | Failed | Skipped / blocked | Evidence |
|---|---:|---:|---|---|
| Full backend SQLite run | 729 | 1 test expectation, corrected below | 1 PostgreSQL-only | `artifacts/catalogue-backend-final.xml` |
| Corrected attachment/version/scope/MIME retest | 2 | 0 | 17 deselected for this targeted retest only | `artifacts/catalogue-attachments-retest.xml` |
| Independent route/RBAC/directory retest | 610 | 0 | 17 deselected; other workflows included in full run | `artifacts/catalogue-rbac-directory.xml` |
| PostgreSQL new-workflow and concurrency acceptance | 20 | 0 | 0; disposable loopback cluster stopped, password file removed | `artifacts/catalogue-postgres.xml` |
| Complete browser regression | 45 | 0 | 0; all eight roles / seven viewports | `artifacts/catalogue-browser-full.xml` |
| Additional gallery/directory browser scenarios | 2 | 0 | 0 | `artifacts/catalogue-directory-gallery-browser.xml` |
| Earlier catalogue/native targeted browser scenarios | 8 | 0 | 0; overlap with full browser suite, do not add twice | `artifacts/catalogue-browser.xml` |
| Web units | 102 | 0 | 0 | `artifacts/catalogue-web-unit.txt` |
| Web production build | Passed | 0 | 0 | `artifacts/catalogue-web-build.txt` |
| Legacy Expo units (source unchanged) | 6 | 0 | 0 | Current terminal result; baseline `artifacts/phase1-mobile-unit.txt` |
| Build/backup helper cases | 5 | 0 | 0 | `artifacts/catalogue-build-backup-helpers.xml` (also five subtests) |
| Android download/print plugin Java 21 target compile | Passed | 0 | Full APK/handset acceptance remains open | `artifacts/capacitor-parity-native-compile.txt` |
| Production web/native dependency audits | Zero advisories | 0 | No provider/device security certification | `artifacts/catalogue-web-audit.json`, `catalogue-native-audit.json` |
| Backend direct + installed transitive environment audit | Zero advisories | 0 | Isolated environment only | `artifacts/catalogue-backend-audit.json`, `catalogue-backend-environment-audit.json` |
| Disposable SQLite synthetic load/restore | 400 API requests / eight roles; 100 indexed queries | 0 assertions | Representative production load/SLOs and PostgreSQL content restore remain open | `artifacts/catalogue-local-performance.json` |

Across the full backend run and corrected retests, all 730 SQLite-applicable
cases are verified; the additional PostgreSQL-only case passed in the separate
20-case PostgreSQL run. These are 731 unique backend cases across runs, not one
single green SQLite invocation. Browser evidence covers 47 unique cases: 45 in
the full run and two additional gallery/directory cases.

The full backend run's sole failure expected 403 for a student's access to another
author's private draft. The API correctly concealed it with 404. The corrected
assertion still requires denial; the two-case retest passed and includes actual
removal, stale-version refusal, cross-tenant denial and MIME/content mismatch.
Thus the full-run failure is resolved by a targeted retest, not hidden or skipped.
The earlier `catalogue-backend-full.xml` registry failures were corrected by
updating the independent expected-operation map and verified by the 610-case
security/directory rerun and the later full regression. All earlier artifacts
remain historical; counts overlap and must not be summed.

The new current-run SQLite restore verified table schemas and content hashes,
including the five new tables' schemas; those catalogue tables were empty in the
synthetic workload, so populated catalogue restoration is not yet certified.
Load figures are local in-process TestClient measurements, not network/device
capacity or production acceptance. Google Maps provider authentication errors
appeared during parent-map navigation because valid provider configuration is
absent; browser layout/API checks do not verify map delivery.

Still blocked externally: repository push returns 403 for CLI identity Umar-Md,
so successful remote CI is unverified; physical Android/iOS and macOS/Xcode,
real provider credentials/settlement/delivery, release signing and institution
stakeholder sign-off. Remaining implementation/acceptance gaps include biometric
login, dedicated hall tickets, annual automatic birthday scheduling, full domain
translations, guaranteed OS background/cold-start offline behavior and DPDP
organizational/legal readiness. No signed APK/AAB/IPA/store release is claimed.

iOS document-preview callbacks now check controller identity before cleanup or
completion, preventing a stale dismissed/share callback from clearing a later
preview. This is source-reviewed only; Xcode compilation and native runtime
acceptance, including print/share cancellation, remain blocked on macOS/devices.


## Latest Phase 1 correction batch: 2026-12-07

Local corrections and regression are verified on `main`; remote CI is still blocked by repository write access. No application module, page, API, database table, business rule or deployed server was changed in this batch. Changes are limited to existing tests, test cleanup and the existing iOS validation runner configuration.

Confirmed fixes: native tracking expectations now match the already implemented Android/iOS bridge requirement; offline fixtures clear the original user scope after a tenant-switch test; authentication/permission tests verify both 401 and 403 stop replay, retain every queued write, and only remove entries after authorized server success. Upload and attendance selectors now target the exact accessible combobox instead of matching wrapped label text containing option contents. Windows temporary-directory deletion runs after local test servers stop, with the existing path guard retained and bounded filesystem retries. No failing test or assertion was removed.

| Verification | Passed | Failed | Skipped | Evidence |
|---|---:|---:|---:|---|
| Complete backend regression on isolated SQLite | 666 | 0 | 1 PostgreSQL-only case | `artifacts/phase1-backend.xml` |
| PostgreSQL-only concurrency case, separate disposable cluster | 1 | 0 | 0 | `artifacts/phase1-postgres-concurrency.xml`; cluster stopped, password file removed |
| Complete web unit suite | 98 | 0 | 0 | `artifacts/phase1-web-unit.txt` |
| Complete mobile unit suite | 6 | 0 | 0 | `artifacts/phase1-mobile-unit.txt` |
| Browser regression, 37 unique cases | 37 verified after retest | 0 unresolved | 0 | Full run: 35 passed, 2 stale-selector failures and 1 Windows cleanup error; corrected attendance retest: 2 passed, clean exit |
| Production web build | 1 | 0 | 0 | `artifacts/phase1-web-build.txt` |
| Native tracking safety checks | 33 | 0 | 0 | `artifacts/phase1-tracking-rules.txt` |
| Build-helper/backup unit tests | 5 | 0 | 0 | `artifacts/phase1-helper-tests.txt` |
| Local API/database performance and content-verified restoration | Passed | 0 assertions | Not applicable | `artifacts/phase1-local-performance.json` |

Browser evidence is `artifacts/phase1-browser.xml` plus `artifacts/phase1-browser-retest.xml`; this is a full regression followed by targeted fixes/retests, not a claim that the first full run had no failures. All eight roles and every authorized page were checked across seven viewport sizes, including accessibility checks at two widths, mobile navigation, real role workflows and real offline attendance synchronization/conflicts. The backend regression includes the 24 role/institution API cases. These automated checks do not establish complete 32-area business parity, real provider delivery or signed institution UAT.

The isolated Python 3.12 environment is under `.backups/phase1-python312`, separate from the user's system Python. The single SQLite skip was actually executed successfully in the isolated PostgreSQL cluster; no applicable backend case remains untested solely because of that skip. The local performance run used 400 requests over eight roles and concurrency eight, plus 10,000 synthetic database records and content-verified restoration. It ran alongside regression work and is not production capacity/SLO acceptance.

### CI and remaining phases

- Remote submission is blocked: `git push --dry-run origin main` returned GitHub 403, permission denied to `Umar-Md` for `cloutgaint/GAINT-Academy-RBAC`. No alternate account, remote rewrite or API write was used to bypass it. Correct the configured Git write identity/access, then submit the bulk commit and inspect both workflows.
- The prior [iOS run](https://github.com/cloutgaint/GAINT-Academy-RBAC/actions/runs/47797537073) failed before any job steps or compiler execution: its annotation states that no hosted runner was acquired after multiple attempts, with an arm64 capacity notice. Its unavailable log blob returned 404. The existing job now selects `macos-15-intel`, a supported standard runner in [GitHub's runner reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners). Workflow syntax was checked; successful scheduling/build still requires a new remote run. No simulator/build pass is claimed.
- Phase 1: confirmed local failures corrected and available regressions verified; successful CI remains blocked by GitHub write access.
- Phase 2: automated role/viewport/navigation and selected real workflows verified; full institution-wise 32-area operations, translations, performance acceptance and signed UAT remain open.
- Phase 3: complete current Android/iOS builds and physical GPS, camera/QR, payment, push and document validation remain open. Native rule/JavaScript tests do not replace hardware/provider acceptance.
- Phase 4: signed APK/AAB/IPA packages and store release remain blocked on signing, account/provider access, approved configuration and device/UAT acceptance. No production release or deployment was performed.

Consolidated status: `artifacts/phase1-summary.json`. Re-run the existing local gate with `./scripts/phase22-23-acceptance.ps1 -Python "$PWD/.backups/phase1-python312/python.exe"`. Earlier entries below are historical snapshots, including earlier unavailable-runtime and pending attendance-test notes that this execution supersedes. Overall acceptance remains open.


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
