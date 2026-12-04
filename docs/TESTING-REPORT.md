# Verification and testing report

| Check | Most recent result in this workspace |
|---|---|
| React production build | Passed |
| Web unit tests | Passed: 6 suites covering sessions, secure persistence, native tools, language and responsive helpers |
| Python source compilation | Passed for `backend/app` |
| Native dependency audit | Passed: 0 reported vulnerabilities |
| Capacitor Doctor | Passed for Android, Capacitor 8.6.3 |
| Android debug compilation | Passed: 309 Gradle tasks, API 24 minimum/API 36 target |
| Android release APK/AAB compilation | Passed: 419 Gradle tasks with lint-vital checks; validation outputs used generated non-production signing only |
| Debug signature | Passed using APK Signature Scheme v2 |
| Package/permissions | Passed: `com.gaint.academy`; internet, camera, location and notifications |

Versioned debug artifact: `artifacts/gaint-academy-debug.apk`, SHA-256 `886fcb74908645c91bd577796dde49a354109473d400a06b8382541408e6d37e`.

The repeatable consolidated regression command is `bash scripts/phase22-23-acceptance.sh`.

## External evidence required before production

- Final backend/browser regression against the release configuration.
- PostgreSQL migration, load/concurrency and verified restore tests.
- Physical Android matrix covering eight roles, session lifecycle, camera, GPS, QR, push, payments and offline transitions.
- Independent security assessment and privacy/legal review.
- School, College and University UAT with named approvers.
- Signed APK/AAB verification with the organization upload key.
- Play internal test/pre-launch report and management approval.

Any absent mandatory evidence blocks production publication.
