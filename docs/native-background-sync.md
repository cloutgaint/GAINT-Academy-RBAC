# Capacitor Android native background synchronization (Phase 4)

Native support is **limited to attendance POST requests** matching `/api/v1/academic/groups/{id}/attendance`.
All other existing offline operations continue to require foreground WebView replay; this is **not** approval of complete Phase 4.

- WorkManager one-time network-constrained work is scheduled when a previously authorized attendance write is stored; 15-minute periodic work provides a recovery sweep. A synchronized worker ensures no concurrent replays within the process. Exponential backoff starts at 30 seconds. WorkManager persists jobs and respects Doze scheduling and Android constraints; force-stop prevents work until the user explicitly launches the app again.
- The native journal is AES-GCM encrypted using the Android Keystore key already used for session storage, and is not exported in Android backups.
- The native worker requires a pinned HTTPS origin, checks `/auth/me`, attempts server refresh on access-token expiry, checks the tenant, campus, role and user ID against the entry, then posts using the existing idempotency key. It never sends unsaved credentials or accepts a WebView-provided arbitrary API origin.
- HTTP 200–299 marks an item Synced; 409 and other validation failures require manual conflict review; 401/403 block until renewed authorization; temporary failures retry with WorkManager. Entries older than seven days become conflicts.
- Foreground reconciliation only removes a matching IndexedDB record after the native journal reports successful synchronization and matches the original idempotency key. The journal may be retained until the next app launch.
- Logout and an authorized institution switch cancel background jobs and wipe the native journal. Backend permissions remain decisive.
- At-least-once delivery is expected. The server **must implement idempotency** on the attendance endpoint. WorkManager jobs can be delayed by Doze, OEM policies, connectivity and battery saver; they are not guaranteed to run immediately.

## Test requirements still needing a device

Compile an Android debug build using `BUILD_ANDROID=1 VITE_API_URL=https://<test-origin> bash scripts/phase03-05-native.sh` and verify: enqueue then swipe away, airplane mode reconnect, minimize app, terminate its process, device reboot, Doze, rotated tokens, active-account logout, account switch, repeated idempotency, 409 resolution and app force-stop (no work until next launch). Inspect the WorkManager database and local diagnostic screen. Never test against the deployed server.

## Current limitations

Only attendance is handed to Android WorkManager. Encrypted JavaScript queue entries for assignments remain foreground-only. Native status shows last successful replay and items requiring attention, but conflict resolution still requires the existing attendance review screen. Backend authorization and on-device Gradle/device acceptance remain release blockers.
