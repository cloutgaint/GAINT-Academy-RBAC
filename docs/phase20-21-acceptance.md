# Phase 20–21 acceptance

## Phase 20 — offline, synchronization and languages

- The authenticated dashboard, navigation, notices, institution context, academic groups/items/attendance and permitted generic records are cached in IndexedDB after successful online reads.
- Cache records and deferred mutations are AES-256-GCM encrypted with a non-exportable Web Crypto key. Keys, cache entries and queues are namespaced by `tenant_id:user_id`.
- Only attendance and assignment/task submission POST requests are eligible for offline queuing. Administrative, finance, security and approval writes are never silently queued.
- Reconnection triggers ordered replay with an idempotency key. Network failures remain pending; validation/conflict responses require a visible server-version or retry decision from the synchronization indicator.
- Logout deletes the current user's cache, queue and encryption key before clearing credentials.
- The shell exposes online/offline, pending and conflict state. English, Telugu and Hindi can be selected from the authenticated header and the preference is restored on restart.
- The production service worker caches the application shell, while API responses remain under the authenticated encrypted cache policy rather than the service-worker cache.

## Phase 21 — Android debug application

- Capacitor 8 production identity: `com.gaint.academy`, application name `GAINT Academy`.
- All eight role dashboards use the same responsive React build and backend RBAC.
- Locked Android plugins: Camera, Geolocation, Push Notifications, Network, Splash Screen, Status Bar and ML Kit Barcode Scanning.
- Android permissions: camera, coarse/fine location, notifications and internet. Cleartext traffic is disabled; set `VITE_API_URL` to a handset-reachable HTTPS API origin.
- Launcher and splash resources are generated deterministically from `mobile/assets/icon.png` and `mobile/assets/adaptive-icon.png`.
- Debug APK: `artifacts/gaint-academy-debug.apk`. It is debug-signed and must not be distributed as a release build.

Automated build acceptance proves compilation and packaging. Camera, GPS, QR scanning, notification delivery, payment checkout and eight-role behavior still require the attached physical-device checklist because hardware/provider behavior cannot be certified by Gradle.

Build again with:

```bash
BUILD_ANDROID=1 VITE_API_URL=https://your-device-reachable-api.example bash scripts/phase03-05-native.sh
```
