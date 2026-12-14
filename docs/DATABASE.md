# Database and migration guide

PostgreSQL is the production database. SQLite is supported only for isolated automated tests. All business rows are tenant-scoped; campus-sensitive rows additionally carry campus scope, and relationship checks prevent cross-tenant references.

## Logical domains

| Domain | Core records and relationships |
|---|---|
| Identity/tenancy | Institution → Campus; User → memberships/campus assignments; permission overrides apply to role or user |
| Academics | AcademicGroup → allocations → users; items → submissions; subjects/courses/curricula/terms and grading policies; attendance and timetable reference groups |
| Finance | FeeStructure → group allocation → invoice plan/installments; FeeInvoice → payments → adjustments/refunds; reconciliation references payments |
| HR | HR masters (department/designation/shift) → employee → attendance, leave allowance, salary, payroll, documents and evaluation |
| Campus/safety | Vehicle/route/stop/driver/assignment; consent and student locations; SOS; hostel, visitor, stock and asset workflows |
| Communication | Message → per-user/channel delivery → retry/receipt; preferences and push subscriptions |
| Compliance | Control → evidence/findings/corrective action; audit event → hash seal |

## Constraints and integrity

Unique constraints protect external payment references, tenant master codes, deliveries and other idempotent records. Foreign keys preserve parent-child relationships. Workflow transitions are validated by API handlers and sensitive approvals use separation of duties. Audit integrity seals form a tenant-specific digest chain and evidence uploads retain SHA-256 digests.

## Migration procedure

The current application registers all SQLAlchemy metadata before startup and creates missing tables. This is safe for a new empty database but is not a substitute for reviewed production migrations. Before upgrading an existing environment:

1. Stop writes and take a verified PostgreSQL logical backup.
2. Generate and review an explicit schema diff in staging.
3. Convert destructive or type-changing operations into expand/backfill/contract migrations.
4. Apply using a least-privileged migration identity.
5. Run tenant-isolation, workflow and restore tests.
6. Record migration ID, checksum, operator, timings and rollback decision.

Never run table drops, column narrowing or bulk backfills automatically during application startup. Database restore testing remains a release gate, not merely backup-file creation.
