# Operations and maintenance guide

## Monitoring

Monitor HTTPS/API availability, latency/error rate, authentication failures, queue/delivery failures, payment callback/reconciliation exceptions, database capacity/locks, backup age, audit-integrity failures and mobile crash/ANR reports. Alerts need an owner, severity, response target and escalation path.

## Backup and restore

Take encrypted PostgreSQL backups with retention and off-site separation. Record checksums and backup identity. At least quarterly, restore into an isolated environment, validate row counts/constraints, run tenant isolation and login/workflow checks, and document recovery point/time. Back up signing keys separately under dual control; never put them in database backups or Git.

## Routine schedule

- Daily: health, failures, reconciliation exceptions, backup completion and security alerts.
- Weekly: capacity trends, notification retries, audit-chain verification and unresolved findings.
- Monthly: dependency updates, access review, restore sample, expired records and provider credential review.
- Quarterly: full restore/DR exercise, eight-role regression, Android compatibility/security review and incident tabletop.

## Troubleshooting

- CORS: confirm exact browser origin in `CORS_ORIGINS`; handset native requests are not fixed by allowing `127.0.0.1`.
- Mobile API failure: use a handset-reachable HTTPS origin with trusted certificate; rebuild because `VITE_API_URL` is compiled into assets.
- Offline conflict: open the status indicator, choose server version or retry after reviewing the latest online data.
- Push/email/SMS: inspect delivery/retry state and provider credentials; never log message content or secrets unnecessarily.
- Payment mismatch: refresh server status, inspect verified callback and reconciliation; do not manually mark paid without external evidence.
- Audit integrity failure: stop destructive maintenance, preserve logs/backups and start incident response.

## Change and rollback

Every release needs reviewed migrations, staging evidence, immutable source/artifact hashes, approval and rollback criteria. Roll back application binaries only when schema compatibility is established. Restore data only under an incident/change record and never overwrite the sole recoverable backup.
