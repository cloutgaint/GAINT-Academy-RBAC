# QR scanner fallback

Implemented 2026-12-07 for the shared Capacitor interface.

- Native QR scanning first checks camera permission and uses the installed scan
  interface when available. On Android, the Google scanner module is checked
  before opening it.
- When that interface/module is unavailable, the native Camera captures a QR
  photo without saving it to the gallery. The existing bundled ML Kit reader
  decodes its local image path, so this path does not require the Google scanner
  module or WebView `BarcodeDetector` support.
- Camera permission denial and scan cancellation stop the operation; they never
  open a second camera interface automatically.
- Image uploads and camera previews use a lazy local jsQR decoder when
  `BarcodeDetector` is absent or reports unsupported formats. Processing is local,
  downsampled to at most 2048 pixels on the longest edge, and QR contents are
  returned as text. The application does not navigate to scanned URLs or trust
  an identity/attendance code without backend verification.
- File uploads use `createImageBitmap` when available and otherwise use local
  object URLs and image load/error events. Camera preview decoding also works
  without `Image.decode`. Temporary bitmaps are closed and local file URLs are
  revoked after successful or failed decoding.
- Authorized identity reviewers now have a native **Scan QR with camera** action
  alongside the existing image-upload and manual-code paths.

Quick check from `web`:

```powershell
node --test tests/native-tools.test.js
npm run build
```

Verified: 16 targeted unit tests passed, including decoding a real independent
ReportLab-generated QR fixture with jsQR, missing Google-module fallback,
permission denial and cancellation. Production web build passed. The npm audit
performed while installing the pinned `jsqr@1.4.0` dependency reported zero
vulnerabilities.

Physical-device acceptance remains required for Google-module availability,
native camera permission/cancellation, local-image URI access and QR focus/lighting.
