# API operations guide

The authoritative machine-readable contract is [openapi.json](openapi.json). In a running environment, interactive documentation is available at `/docs` and the schema at `/openapi.json`.

## Authentication

Clients authenticate with `POST /api/v1/auth/login`. Successful login returns short-lived access and rotating refresh tokens; MFA-capable accounts may first receive a challenge. Send the access token as `Authorization: Bearer <token>`. Refresh through `/api/v1/auth/refresh`, revoke through `/api/v1/auth/logout`, and never place tokens in URLs. Native tokens are Android-Keystore encrypted.

Every protected request derives tenant, campus, role and credential version from the validated account. Password change, administrative reset or deactivation invalidates older credentials. Permission checks combine the operation registry, role navigation policy, tenant overrides and handler-level ownership/campus scoping.

## Endpoint families

| Family | Purpose | Principal roles |
|---|---|---|
| `/api/v1/auth` | Login, MFA, recovery, refresh and logout | Public/authenticated |
| `/api/v1/institutions`, `/session`, `/permissions` | Tenant, campus, branding and access control | Admin; scoped reads |
| `/api/v1/academic` | Groups, curricula, timetable, attendance, assignments, exams and reports | Admin, Teacher, Student, Parent |
| `/api/v1/finance`, `/gateway` | Fee structures, invoices, partial payments, adjustments, refunds, reconciliation and gateway callbacks | Accounts, Admin; scoped payer reads |
| `/api/v1/hr` | Employee master, attendance, leave, payroll, documents, recruitment and performance | HR, Admin |
| `/api/v1/transport` | Vehicles, routes, consent, assignment and tracking | Campus Admin, Admin; linked users |
| `/api/v1/compliance` | Controls, evidence, findings, integrity chain and reports | Auditor read; Admin manage |
| `/api/v1/communication`, `/notices` | Direct/group/role messages, preferences, scheduling and delivery receipts | Scoped authenticated roles |
| `/api/v1/identity` | Identity QR and controlled document lifecycle | Authenticated/scoped verifiers |
| `/api/v1/workflows` | Role workflows including events, grievance, LMS and PTM | Four academic roles |

## Operational rules

- JSON is the default request/response format; uploads use multipart form data and exports return PDF.
- Validation failures use `422`, missing scoped resources use `404`, authorization failures use `403`, authentication failures use `401`, and state/idempotency conflicts use `409`.
- Lists are bounded and commonly accept `offset` and `limit`. Clients must not infer access from navigation; the API is authoritative.
- Payment and delivery callbacks require configured signature secrets. Client-side success is never settlement evidence.
- Offline clients queue only attendance and assignment submission. An `Idempotency-Key` accompanies replay; conflicts require an explicit server-version or retry decision.
