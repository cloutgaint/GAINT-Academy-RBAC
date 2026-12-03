# Phase 02 architecture decision and acceptance

Recommendation: Capacitor for React reuse, retain Expo until device validation. Neither architecture is frozen. Capacitor reduces duplicate UI work; Expo offers dedicated native UI and existing SecureStore integration. Both require device testing.

Prototype features: responsive shell, native encrypted session, foreground GPS/SOS, local camera preview, QR decoding where BarcodeDetector is supported, notification permission. No document upload, reliable cross-device QR scanner, FCM/APNs registration or delivery, background tracking or iOS implementation is provided. Camera previews may leave temporary files; use synthetic documents only. Notification permission is not push delivery.

Acceptance: run scripts/phase02-check.sh; resolve tar advisory in isolated prototype; generate fresh prototype and compile debug APK; verify Keystore restore/logout, denied GPS permissions, tenant/role isolation, camera and QR on actual device, notification permissions. Configure FCM and authorized token lifecycle before delivery. Verify privacy/guardian consent and retention before real student data. Approve architecture only after these gates. No production deployment.
