# Push, deep linking and secure offline acceptance — 2026-12-07

Implemented on `main`; no deployed server changes. This is the latest mobile follow-up, separate from earlier regression snapshots.

## Implementation

- Android push registration handles permission denial, errors, timeout, concurrent starts, token rotation, process restart and unregister. Tokens persist encrypted through the Android Keystore session bridge. Previously enabled registration resumes after authenticated restore only when Android permission remains granted. Institution switching unregisters the old registration first. Provider notifications contain generic text and an inbox target with recipient/tenant identifiers; private message content stays in the authenticated API. Invalid FCM registrations are deactivated by the worker.
- Notification actions initialize before session restore. A cold-start action waits for a matching authenticated identity. Only the inbox can open, through the role's server-supplied navigation; payload URLs and foreign tenant/user targets are ignored. Foreground messages refresh an open inbox. The inbox refetches through normal API authorization; payloads never authorize record access or switch institution.
- Offline operations pin tenant, user, campus, role and session token. AES-GCM authenticates record identity. Android encrypts through Keystore without exporting its key into IndexedDB; missing native secure storage fails closed. Browsers use a nonexportable WebCrypto key in IndexedDB. Concurrent key creation is serialized, including across tabs. Replay is single flight, uses a guard immediately before attaching credentials, and stops on authentication/permission errors. Logout invalidates in-flight operations before deletion; credential cleanup still runs if IndexedDB deletion fails. Cache reads expire after 24 hours; mutations older than seven days require conflict review. Individual serialized items are limited to 2 MiB. Only attendance/submission POST routes can queue; bearer tokens are excluded from persisted replay headers.
- Existing pre-change offline records are not replayed under the new campus/role namespace. They remain encrypted and are removed for that tenant/user on logout. Previously pending legacy mutations require review/re-entry against server records; no automatic reassignment to a campus is safe. Browser origin compromise can access its WebCrypto key; this is not a claim of browser hardware-backed protection.

## Verified results

| Check | Passed | Failed | Skipped | Status |
|---|---:|---:|---:|---|
| Web unit suite | 65 | 0 | 0 | Passed; includes 24 new push/offline cases |
| Production web build | 1 | 0 | 0 | Passed |
| Changed Python source/test syntax | 2 files | 0 | 0 | Passed; API execution not implied |
| Native-check PowerShell parser | 1 | 0 | 0 | Passed |
| Focused Java compile attempt | 0 | 1 attempt | 0 | Missing pre-existing AcademyDownloadsPlugin compiled dependency (2 unresolved references); full native build required |
| New backend push provider adapter test | — | — | — | Not executed: Python 3.12/dependencies unavailable |
| Latest browser regression, backend suites and full APK/lint | — | — | — | User terminal handoff; earlier passes remain historical snapshots |
| Actual FCM/device receipt, Android Keystore/OEM behavior | — | — | — | Blocked on Firebase config/credentials, complete native build and physical device |
| iOS push, APNs/deep-link/offline native acceptance | — | — | — | Pending native iOS implementation, macOS signing/provider/device access |

Evidence: `artifacts/mobile-push-offline-unit.txt`, `artifacts/mobile-push-offline-build.txt`, `artifacts/mobile-push-offline-summary.json`. Unit tests use real WebCrypto with an IndexedDB API test implementation. Native/provider adapters use test doubles; they do not prove hardware encryption or external delivery. No long regression was skipped inside a runner: it was deliberately handed off as requested. Overall acceptance remains open.

## Terminal commands

Run from the repository root. Install Python 3.12 first if `py -3.12 --version` fails (only Python 3.15 was detected here). The backend pinned environment requires 3.12.

```powershell
winget install --id Python.Python.3.12 --exact --source winget
# Open a new terminal after installation, then:
py -3.12 -m venv .backups/acceptance-venv
.backups/acceptance-venv/Scripts/python.exe -m pip install -r backend/requirements-testing.txt
./scripts/phase22-23-acceptance.ps1 -Python "$PWD/.backups/acceptance-venv/Scripts/python.exe"
```

The full acceptance script runs the local backend/browser/mobile/security/performance/restore checks already defined by the repository. Real providers, physical devices, DPDP evidence and institution UAT remain separate gates.

For the Android build, install JDK 21 and the Android SDK, then supply approved testing configuration:

```powershell
$env:JAVA_HOME = Read-Host 'Absolute JDK 21 installation directory'
$env:ANDROID_HOME = "$env:LOCALAPPDATA/Android/Sdk"
$testApi = Read-Host 'Approved handset-reachable HTTPS test API origin'
$firebaseJson = Read-Host 'Absolute path to test-project google-services.json'
./scripts/mobile-native-check.ps1 -ApiOrigin $testApi -Python "$PWD/.backups/acceptance-venv/Scripts/python.exe" -GoogleServicesJson $firebaseJson
```

The script validates the Firebase app ID and copies configuration into ignored generated build output. It does not deploy or change the API server. Configure the separate worker's test-project `GOOGLE_APPLICATION_CREDENTIALS` and install `backend/requirements-communication.txt` in the backend environment before actual FCM testing; never commit provider credentials.

On a test handset, verify permission denied/granted, foreground/background delivery, notification tap with app open/closed/signed out, mismatched account rejection, process restart, token rotation, unregister and institution switching. Verify airplane-mode cache/replay/conflict behavior, logout during writes/replay, tampered ciphertext rejection, Keystore loss, and no cross-user/campus/role recovery. Record actual provider submission and handset receipt separately. Repeat authorized-role and institution UAT before acceptance.
