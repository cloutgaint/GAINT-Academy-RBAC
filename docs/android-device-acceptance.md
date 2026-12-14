# Android device acceptance
Use a dedicated authorized test device and synthetic accounts. Do not use production API or real student data.
Run ANDROID_SERIAL=<serial> VITE_API_URL=https://<test-api> bash scripts/android-device-check.sh
The script builds, installs and starts the debug APK; it does not prove functional correctness.
Record device model, Android version, commit, APK SHA256 and pass/fail evidence for:
- Login each of eight roles; verify menu and forbidden API access.
- Force stop and restart: valid session restores; expired session fails closed.
- Logout and restart: no restored session.
- Deny GPS permission, grant it, share test location; linked guardian sees it; unrelated guardian cannot.
- Confirm and cancel SOS using test accounts only.
- Camera permission denial and grant; capture synthetic document; clear preview.
- QR scan a known test code through the ML Kit native scanner and verify no action is taken without confirmation.
- Notification permission grant/denial and a configured test push delivery.
- Network disconnect and reconnect; verify cached dashboard/tasks, queued attendance/submission replay, conflict choice and failed-sync retry.
- Rotate, background/resume, Android back navigation, small-screen layout.
No release acceptance until all required features are implemented and tested.
