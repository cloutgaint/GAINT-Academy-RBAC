# Offline attendance and automatic synchronization: 2026-12-07

Implemented on `main`; no deployed server changes. This follows the push/offline hardening in commit 30573be.

## Behavior

Teachers and institution administrators can save attendance from a previously loaded group while disconnected in an authenticated, open app. The form requires a known server baseline and validates student ID, real/nonfuture date and status. It immediately queues encrypted data when the browser reports offline, without waiting for the API timeout. Pending/failed/conflicted marks appear separately from confirmed server records. Duplicate pending marks for the selected student/date disable further saves until reviewed. The UI distinguishes device storage from server confirmation and refreshes after synchronization.

Synchronization runs after authenticated startup, browser reconnect, focus, visibility resume, native Network reconnect, and every 30 seconds while the document is visible. A native reconnect can override a stale WebView offline flag. Runs do not overlap; retries keep the original request key and encrypted creation order. Temporary errors retain the queue and defer subsequent writes. Authorization, missing-resource and validation failures require review; conflicted marks block subsequent changes to the same student/date. Removing a local copy never reverses an already accepted server write.

The backend rechecks role, tenant, group allocation, roster and approved leave for every save. New keyed attendance writes require `expected_status` (including explicit null for a previously absent record). A changed status returns 409 rather than replacing the server mark. A receipt keyed by tenant/user/request key atomically commits with attendance and audit. Replaying an accepted request returns its original response without repeating the write or audit, even if a later authorized edit changed attendance. Reusing a key for different data returns 409. Concurrent existing-row changes use a conditional update; new-row uniqueness and receipt constraints remain enforced. Existing synchronous/QR clients remain compatible without a request key.

`attendance_sync_receipts` is a new additive table registered in SQLAlchemy metadata. The repository's normal local `create_all` startup creates it; no existing table columns are changed. Production schema review/migration and deployment remain external acceptance requirements. No deployed database was modified.

Offline cache/queue encryption, tenant/user/campus/role/session boundaries, Keystore fail-closed handling, seven-day queue review and 24-hour cache-read limit remain in place. Older queue entries lacking a baseline require review rather than an unsafe overwrite.

## Verified results

| Check | Passed | Failed | Skipped | Status |
|---|---:|---:|---:|---|
| Web unit suite | 78 | 0 | 0 | Passed; 13 new queue/scheduler cases |
| Production web build | 1 | 0 | 0 | Passed |
| Python syntax | 3 files | 0 | 0 | Passed; not API execution |
| Browser acceptance source syntax | 1 | 0 | 0 | Passed; not browser execution |
| New real API/database cases | - | - | - | 7 pending; Python 3.12 environment unavailable |
| New real browser acceptance cases | - | - | - | 2 pending; local backend requires Python 3.12 |
| Native handset and institution UAT | - | - | - | Pending physical-device access and institution sign-off |

Evidence: `artifacts/offline-attendance-unit.txt`, `artifacts/offline-attendance-build.txt`, `artifacts/offline-attendance-summary.json`. Unit tests use actual WebCrypto and the IndexedDB API test implementation; native connectivity is a test adapter. No provider/device acceptance is inferred. No test runner skipped cases. The long regression is handed off as requested, and earlier passing totals are historical snapshots.

## Terminal verification

Install Python 3.12 first if `py -3.12 --version` fails; only Python 3.15 was detected here. From the repository root:

```powershell
# First-time setup, after Python 3.12 is installed:
py -3.12 -m venv .backups/acceptance-venv
.backups/acceptance-venv/Scripts/python.exe -m pip install -r backend/requirements-testing.txt

# Focused real API/database checks (isolated test database):
Push-Location backend
try { & ../.backups/acceptance-venv/Scripts/python.exe -m pytest tests/test_offline_attendance.py -q } finally { Pop-Location }

# Focused real browser checks; Playwright starts its isolated local API/web servers:
$env:PYTHON = "$PWD/.backups/acceptance-venv/Scripts/python.exe"
Push-Location web
try { npx.cmd playwright test e2e/offline-attendance.spec.cjs --workers=1 } finally { Pop-Location }

# Full existing acceptance gate:
./scripts/phase22-23-acceptance.ps1 -Python "$PWD/.backups/acceptance-venv/Scripts/python.exe"
```

For handset acceptance, use the existing [native build handoff](mobile-push-offline-acceptance.md). Check airplane mode, app background/resume, weak/intermittent networks, server timeout after commit, permission/allocation revocation, competing teacher edits, approved leave, process restart/reconnect, and logout/scope switching. Repeat with authorized teachers/admins across School, College and University. Confirm actual server records and audit counts, not just the queue count.

## Remaining boundaries

Automatic synchronization runs while the app is open/foreground; this does not implement OS background job scheduling after force-stop. A cold start still requires online session verification; offline attendance requires an already authenticated session and previously loaded group/roster. Logout intentionally clears local queued data; cleanup captures and invalidates the active scope before the signed-in UI unmounts. Browser offline page reload also depends on available app assets; no new service-worker installation is claimed. Native lifecycle/Keystore, complete backend/browser regression, schema rollout review and institution UAT remain open. Overall Phase 22-23 acceptance is not complete.
