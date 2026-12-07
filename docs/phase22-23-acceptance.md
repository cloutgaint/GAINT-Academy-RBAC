# Phase 22–23 acceptance status

## Verification record: 2026-12-06

The 2026-12-07 mobile follow-up expanded final regression to **35 browser tests,
613 SQLite passes plus one PostgreSQL-only skip, 614 PostgreSQL passes and 20 web
unit passes**. Android student background GPS, form/table improvements and native
compile/lint evidence are documented in
[mobile acceptance](mobile-parity-background-acceptance.md) and
`artifacts/mobile-final-summary.json`. The record below preserves the earlier
Phase 22–23 baseline; overall release acceptance remains open.

This record supersedes the planning-only evidence below. Work was performed on
`main` using isolated local fixtures; the deployed server was not modified.

| Step | Testing | Verified result / remaining gate |
|---:|---|---|
| 1 | Targeted browser tests | Prior 14-pass result retained; included workflows also covered by the full regression |
| 2 | Full browser regression | **26 passed, 0 failed, 0 skipped**, repeated against security-patched backend dependencies; `artifacts/phase23-browser-patched.xml` |
| 3 | Backend API/database | **SQLite: 610 passed, 0 failed, 1 PostgreSQL-only skip. PostgreSQL 17: 611 passed, 0 failed, 0 skipped**, including the concurrent timetable test; `artifacts/phase23-backend-final.xml` and `artifacts/phase23-postgres-final.xml` |
| 4 | Frontend | **14 unit tests passed**; Vite production build passed |
| 5 | Mobile | **3 session tests passed**; Android and iOS Hermes exports passed |
| 6 | RBAC/tenant isolation | Added **24 passing API cases** (eight roles across three separate School/College/University tenants); full route/role matrix retained; route-discovery/OpenAPI completeness verified |
| 7 | Security/dependencies | Web, mobile and Capacitor npm audits: **0 vulnerabilities**. Patched backend audit: **0 known vulnerabilities**; independent assessment remains open |
| 8 | Load/database performance | SQLite and PostgreSQL baselines each passed 400 authenticated requests at concurrency 8 with 0 assertion failures; indexed queries over 10,000 synthetic rows. PostgreSQL API p95 94.006 ms, query p95 0.780 ms. Production workload/SLO acceptance remains open |
| 9 | DPDP readiness | Engineering gap review completed; approved notice, retention, request handling, child-data governance and legal evidence remain open |
| 10 | Backup/restoration | **SQLite and PostgreSQL restores passed**, comparing columns/constraints/indexes (PostgreSQL), schema/integrity (SQLite), row counts and content hashes across 85 tables. Production RPO/RTO and operator recovery acceptance remain open |
| 11 | Real payment/providers | Automated contract/signature/idempotency/refund/callback tests included in backend regression; authorized gateway/email/SMS/push/maps credentials and real receipts remain required |
| 12 | Android/iOS | Both JavaScript/Hermes exports passed; existing Android APK hash/package/SDK metadata checked; ADB reports no attached device. Native builds, hardware flows and signing remain open |
| 13 | Institution UAT | External School/College/University signatures pending for all eight roles |
| 14 | Final acceptance documents | Evidence and blocker register updated; overall release acceptance remains **open** |

The initial backend audit reported advisories affecting PyJWT, pypdf, pytest,
python-multipart and Starlette. Pins were updated with compatible FastAPI support.
Before/after inventories are in `artifacts/phase23-backend-audit*.json`.
No advisory was suppressed. Test discovery was adapted to FastAPI's lazy included
routers, with an independent OpenAPI completeness assertion to prevent lost RBAC
coverage. Windows SQLite cleanup now disposes pooled connections before deleting
test files. Backup verification now compares row contents, not only table counts.

Intermediate reports with `patched` or `phase23-postgres.xml` recorded test-harness
failures before effective-route discovery and path-format normalization were
fixed. The `final.xml` reports are authoritative. Initial Python 3.15 collection
and missing-Chromium startup failures were resolved using isolated Python 3.12
runtimes and the required browser binary. The final backend runs have one
Starlette TestClient/httpx deprecation warning; no failed assertions remain.

The PostgreSQL baseline is synthetic, uses in-process TestClient traffic and ran
locally alongside other verification. It establishes a repeatable measured
baseline, not an agreed capacity, network latency or production SLA.

See [external acceptance register](phase23-external-acceptance.md) for remaining
engineering requirements, provider/device dependencies and the 24-cell UAT matrix.
API fixture checks and responsive browser checks do not establish every business
workflow for all 24 role/institution combinations.

## Repeatable checks

Use Python 3.12 and install `backend/requirements-testing.txt`, plus locked web,
mobile and native dependencies. Install Playwright Chromium before browser tests.
The Windows runner continues independent checks after a failure, saves per-check
logs/results and exits nonzero if any check fails:

```powershell
./scripts/phase22-23-acceptance.ps1 -Python /path/to/python.exe
```

Run the Unix gate from the repository root:

```bash
bash scripts/phase22-23-acceptance.sh
```

To repeat PostgreSQL verification, configure `ACADEMY_TEST_POSTGRES` for a
dedicated local `gaint_test_*` database and run backend pytest. To repeat its load
and restore baseline, point that variable at a **different empty** dedicated local
database, add PostgreSQL client tools to PATH, then run:

```bash
python scripts/phase23-local-performance.py --postgres --output artifacts/phase23-postgres-performance.json
```

The performance harness rejects non-local databases, unexpected names and
non-empty PostgreSQL schemas. Backup source writes must be paused for schema and
content comparison. Do not point these commands at an application deployment.

It runs all backend pytest tests, web/mobile dependency audits, web unit tests
and production build, Chromium browser specs against an isolated seeded SQLite
database, and mobile unit tests. Browser tests cover the eight roles, currently
implemented workflows, and institution profile configuration for School,
College and University. Document scanning is disabled only for this synthetic
local browser fixture; scanner behavior is covered by backend tests.
`SKIP_BROWSER_E2E=1` is available only for environments without a Playwright
Chromium installation; a skipped browser run is not an acceptance pass. The
browser suite uses demo fixtures and a disposable local database.

## Phase 22 — end-to-end testing

| Scope | Automated evidence | Remaining acceptance |
|---|---|---|
| Backend workflows, API, auth lifecycle, RBAC and tenant boundaries | Backend regression suite; includes existing multi-tenant and role-policy tests | Review per-module coverage against deployed configuration |
| Frontend and API integration | Web unit tests, production build, Playwright workflows | Expand browser data-driven coverage to every role/module in all institution kinds |
| School, College and University | Backend hierarchy/institution tests and browser profile configuration cover each kind | Complete every module workflow per kind and institution-admin sign-off |
| Eight roles and responsive UI | Mobile accessibility browser spec iterates role navigation and viewport sizes | Execute on the isolated browser environment; physical-device verification remains separate |
| Native mobile | Mobile session/unit tests | Android/iOS device matrix, offline transitions and hardware/plugin acceptance |

## Phase 23 — security, performance and UAT

| Category | Automated evidence | Remaining acceptance |
|---|---|---|
| Authentication and authorization | Auth lifecycle and RBAC tests | Production token/session policy review and independent security assessment |
| Tenant/data isolation | Backend tenant-scoped API tests | Full endpoint-by-endpoint isolation review with representative tenant data |
| API/database | Backend regression and SQLite test database | Production database query plans, rate-limit/load validation, backup restoration |
| Frontend performance | Production build output and lazy-loaded parent tracking map | Establish and enforce agreed load-time, memory and bundle budgets |
| Privacy/DPDP | Consent-related workflow tests where implemented | Legal/privacy review, consent records, retention and deletion evidence |
| UAT | No external UAT evidence is generated by automated tests | Signed acceptance from School, College and University users across the listed roles |

Passing the script is automated regression evidence only. It must not be
reported as completion of the external, device, compliance, penetration-test,
or institution-wise UAT gates above.
