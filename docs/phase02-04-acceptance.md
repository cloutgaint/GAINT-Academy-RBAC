> Historical Expo architecture/acceptance snapshot. The 2026-12-07 user decision
> selects Capacitor for current parity work; see [current decision](phase02-decision.md)
> and [catalogue acceptance](mobile-catalogue-acceptance.md). Prior evidence does
> not certify the current native build or replace remaining device gates.

# Phases 02–04 — implementation and acceptance

Last verified: 2026-12-04

## Final mobile architecture

Expo SDK 58 / React Native is the production mobile application. It owns the
permanent Android application ID and iOS bundle ID `com.gaint.academy`, uses
native secure storage, and has generated Android and iOS projects. The existing
Capacitor application remains an isolated proof of concept for evaluating reuse
of the Vite React interface; its `.poc` package ID must not be promoted or used
for store releases.

This decision is technically approved in the repository. It avoids two mobile
products owning the same identity and keeps credentials out of browser storage
in the production app.

## Phase 02 — Mobile architecture

| Functionality | Result |
| --- | --- |
| React frontend compatibility review | Completed; Capacitor proof of concept retained for UI-reuse comparison |
| React Native and Capacitor comparison | Completed; Expo/React Native selected for production |
| Capacitor prototype | Implemented in `native-app`, `native-poc`, and the phase scripts |
| Android prototype generation | Implemented |
| Responsive web integration | Implemented and covered by web tests/build |
| Secure storage prototype | Implemented; production app uses `expo-secure-store` and fails closed |
| GPS integration prototype | Implemented |
| Camera integration prototype | Implemented in the isolated Capacitor proof of concept |
| Notification permission prototype | Implemented in the isolated Capacitor proof of concept |
| Android emulator acceptance | Passed on API 37 on 2026-12-04 |
| Physical-device acceptance | Requires a connected Android handset; not replaceable by an emulator |
| Final architecture approval | Technical decision completed and recorded above |
| iOS compatibility verification | Config and native project generation passed; Xcode/device execution requires macOS |

## Phase 03 — Mobile application foundation

| Functionality | Result |
| --- | --- |
| Expo configuration | Implemented on SDK 58 |
| Android application structure | Generated and compiled successfully |
| API connectivity | Axios client, bearer authentication, refresh retry, and session-expiry handling implemented |
| Mobile navigation | Authenticated stack and role-specific safety/tracking routes implemented |
| Native plugin integration | SecureStore and Location linked; Capacitor proof of concept covers camera/notification permission |
| Android build automation | Gradle wrapper and Expo scripts implemented |
| Permanent package ID | `com.gaint.academy` on Android and iOS |
| Icons and splash screen | Final generated brand assets wired into Expo, Android, and iOS |
| Emulator functionality | APK installed and login screen launched without a native/JS crash |
| Physical-device functionality | Requires a connected handset for final hardware acceptance |
| iOS application setup | Native Xcode project generated, iOS 16.4 minimum configured |

Android evidence: `assembleDebug` completed successfully, the APK installed on
`sdk_gphone64_x86_64`, `MainActivity` became the top resumed activity, and the
running package reported version code 1 / version 2.0.0. The build warnings are
upstream Gradle/React Native deprecations and did not fail compilation.

## Phase 04 — Authentication and security

| Functionality | Result |
| --- | --- |
| Login and logout | Implemented with server-side refresh-token revocation |
| JWT authentication | Implemented with 15-minute access tokens |
| Eight-role authentication | Covered by the existing RBAC suite |
| Password hashing | Implemented with the existing password-hash service |
| Password reset by Admin | Implemented; all refresh sessions are revoked |
| Account activation/deactivation | Implemented; deactivation revokes refresh sessions |
| Token invalidation after password change | Implemented |
| Tenant and campus validation | Implemented in authentication/RBAC dependencies |
| Secure native session storage | Access and refresh tokens use `expo-secure-store` |
| Unauthorized API restrictions | Implemented and regression-tested |
| Forgot password and email recovery | Implemented with generic responses, expiring one-use tokens, and SMTP delivery |
| MFA / OTP authentication | Implemented with expiring six-digit email OTP challenges, attempt limits, enrollment, disable, and admin control |
| Refresh-token lifecycle | Implemented with hashed storage, rotation, expiry, logout revocation, and account/password revocation |
| Secure storage testing | Store behavior unit-tested; native module loaded in the accepted emulator build |
| Latest dependency regression | Expo Doctor 19/19, npm audit 0 vulnerabilities, backend suite passed |

Production email delivery requires deployment-specific SMTP credentials from
`backend/.env.example`. `AUTH_TEST_MODE` must remain false outside automated
tests. Password-recovery responses deliberately do not reveal whether an email
address exists.

## Verification commands and results

- Backend: `310 passed, 1 skipped` (the skip is the optional external PostgreSQL test).
- Web: production Vite build passed; Node tests passed; npm audit found zero vulnerabilities.
- Mobile: Expo Doctor `19/19`; Android bundle export passed; session-store tests passed; npm audit found zero vulnerabilities.
- Android: x86_64 debug Gradle build, installation, launch, and crash-log check passed.

Run `bash scripts/phase02-04-check.sh` for the repeatable source and automated
acceptance checks. Set `BUILD_ANDROID=1` to compile the debug APK. Set
`DEVICE_ACCEPTANCE=1` only when a booted emulator or Android handset is visible
to ADB; the script will install, launch, and confirm the package process.

## External acceptance gates

Software implementation is complete. The following results cannot be honestly
manufactured in this Linux workspace:

1. Camera, GPS, notification, biometric/keystore, restart, and network-change
   tests on a named physical Android handset.
2. Xcode build, signing, simulator/device launch, camera/GPS/notification, and
   Keychain validation on macOS.
3. Live password-recovery and MFA email delivery using the production SMTP
   provider and approved sender domain.

Record the device models, OS versions, tester, date, and observed results before
store or production acceptance.
