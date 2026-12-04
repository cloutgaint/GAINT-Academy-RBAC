# Security and compliance readiness

## Implemented controls

- Short-lived JWT access, rotating refresh lifecycle, MFA/email OTP, password recovery, password hashing, credential-version invalidation and account activation controls.
- Operation-level RBAC with tenant overrides, page/action policy, handler ownership checks, campus scoping and read-only auditor restrictions.
- Tenant-scoped queries and relationship validation; no authorization decision relies on hidden UI alone.
- Android Keystore AES-GCM session storage; encrypted, non-exportable-key offline cache isolated by tenant/user and purged at logout.
- Signed payment/delivery callbacks, server-calculated balances, reference uniqueness, reconciliation and independent sensitive approvals.
- Audit events, compliance evidence digests and tamper-evident audit sealing.
- File size/type controls, PDF checks, optional malware scanner enforcement, private/no-store responses for sensitive downloads.
- Exact CORS configuration, HTTPS-only production Android build and cleartext traffic disabled.

## Required production controls

Run secrets through an approved secret manager, least-privileged database/provider identities, TLS/HSTS, WAF/rate limits, centralized immutable logs, dependency/container scanning, alerting, encrypted backups, restore drills, incident response and access reviews. Enable ClamAV where evidence uploads are accepted. Rotate keys and revoke departed staff promptly.

## Privacy and governance

Data owners must approve lawful purpose, notices/consent, child-data safeguards, retention schedules, subject-rights handling, processors and cross-border transfers. Location, health, biometrics/camera, communications and payment metadata need explicit minimization and restricted access. The supplied privacy/data-safety drafts require legal and management approval for the actual deployment.

Compliance readiness is not certification. A qualified independent assessment and applicable legal review remain required before production publication.
