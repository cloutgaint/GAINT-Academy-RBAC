# Phase 23 external evidence register

Reviewed 2026-12-06. Automated fixture results do not supply institution signatures,
production performance evidence, provider delivery receipts or device observations.
No deployed server was accessed or modified during this verification.

| Gate | Available evidence | Outstanding requirement and dependency |
|---|---|---|
| PostgreSQL correctness and concurrency | **611 passed, no skips** on an isolated local PostgreSQL 17 cluster; concurrent timetable test passed | Review migrations and release configuration in approved staging; the existing PostgreSQL service was left untouched |
| Capacity and database performance | SQLite and PostgreSQL local baselines: 400 requests each, concurrency 8; PostgreSQL EXPLAIN ANALYZE/BUFFERS and tenant index over 10,000 rows | Approved concurrent-user mix, data volumes, latency/error targets, production-like plans and saturation/soak runs. Local measurements are not capacity acceptance. |
| Backup recovery | SQLite and PostgreSQL content-verified restores passed for 85 tables; PostgreSQL columns, constraints and indexes compared | Production-representative business reconciliation, measured RPO/RTO, encrypted storage/access and recovery operator evidence |
| Payments | Automated provider-contract/signature/idempotency/refund tests | Authorized tenant gateway sandbox credentials, signed callback reachability, partial capture/refund/retry/reconciliation evidence; live acceptance needs separately authorized merchant configuration. |
| Communication providers | Automated workflow/callback tests | Authorized email/SMS/FCM/APNs credentials, real delivery receipts, failures/retries, opt-out handling and device push evidence. |
| Independent security | Automated authorization, isolation and dependency tests | Independent assessment of the approved release configuration and remediation verification. |
| Android | New background-service debug assembly/lint passed; private service, source/dex/web assets and signature verified; 31 native rule checks passed; no attached ADB device | Physical supported-device/OS matrix: all roles, session expiry, secure storage, offline replay, camera/QR, GPS consent/revocation, screen-off/OEM behavior, push and payment return flows; approved handset-reachable HTTPS configuration |
| iOS | JavaScript/session checks | iOS background implementation, macOS/Xcode signing/build environment, APNs configuration and iPhone/iPad device matrix. A JavaScript export cannot establish native iOS acceptance. |
| Maps | Browser workflow displayed provider API errors without an authorized key | Approved Google Maps project/key and origin restrictions; successful provider loading and live location-map verification |

## Privacy/DPDP engineering readiness

This is a source/evidence gap review, not legal certification. The draft privacy
notice and data-safety declaration contain deployment-specific placeholders.

| Requirement | Source evidence | Pending acceptance or implementation |
|---|---|---|
| Tracking consent and withdrawal | `backend/app/transport.py`: active student and linked guardian consent; grant/revoke audit events | Institution-approved child/guardian verification, notice version and purpose records, withdrawal device/provider propagation evidence |
| Location minimization/retention | `backend/app/transport_retention.py`: seven-day maintenance deletion, SOS exception | Approved retention schedule/legal holds; job operation evidence; SOS, documents, finance, messages, backups and offline-copy retention inventory |
| Access and isolation | RBAC route matrix, scoped sessions and tenant tests | Review all sensitive fields and exports against approved purposes and institution policies |
| Individual requests | Privacy draft describes a contact-based process | Named privacy contact, verified identity/guardian process, request tracking/deadlines, export/correction/deletion workflow and end-to-end evidence. A general automated rights-request workflow has not been verified. |
| Processors and notice | `docs/PRIVACY-POLICY-DRAFT.md`, `docs/DATA-SAFETY-DRAFT.md` | Approved provider inventory, processing locations, notices, contacts, incident response responsibilities and applicable legal review |

## Institution UAT signatures

Each cell requires a named representative, institution, release/commit identifier,
dated executed workflow checklist, defects and explicit acceptance decision.
The automated 24-case role/institution matrix verifies selected APIs only.

| Role | School | College | University |
|---|---|---|---|
| Institution Admin | Pending | Pending | Pending |
| Teacher | Pending | Pending | Pending |
| Student | Pending | Pending | Pending |
| Parent / Guardian | Pending | Pending | Pending |
| Accounts | Pending | Pending | Pending |
| HR | Pending | Pending | Pending |
| Campus Admin | Pending | Pending | Pending |
| Auditor | Pending | Pending | Pending |

UAT cannot be signed by an automated agent on behalf of these representatives.
Unapproved privacy requirements, absent native evidence and missing mandatory
production acceptance evidence remain open release requirements.
