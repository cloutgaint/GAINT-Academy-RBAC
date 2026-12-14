# Phase 00 — Project audit, backup and baseline

Run from the repository root:

```bash
bash scripts/phase00-baseline.sh
```

The workflow verifies that `origin` is a reachable GitHub repository, records the
current commit and working-tree state, archives the local source, creates a
database backup, restores that backup into an isolated location, compares the
restored database with the source, and verifies SHA-256 checksums.

Artifacts are written to `.backups/phase00/<UTC timestamp>/` and are intentionally
excluded from Git. Copy the artifact directory to approved off-host storage for
disaster recovery; a backup retained only on the application host is not an
off-site backup.

SQLite backups use the online backup API and restore into a temporary database.
PostgreSQL backups use `pg_dump` custom format and restore into a temporary
database named with the `gaint_restore_test_` prefix, which is deleted after the
test. PostgreSQL client tools and create/drop database permission are required.

Phase 00 is accepted only when the command exits successfully and the generated
`baseline-acceptance.md` reports `PASS`. The active database is never overwritten
by the restore test.
