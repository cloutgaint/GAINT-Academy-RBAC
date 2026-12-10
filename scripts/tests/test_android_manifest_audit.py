import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("manifest_audit", Path(__file__).resolve().parents[1] / "android-manifest-audit.py")
audit_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit_module)

SERVICE = '<service android:name="com.gaint.academy.BackgroundTrackingService" android:exported="false" android:foregroundServiceType="location"/>'


def manifest(permissions=("android.permission.INTERNET",), app_attrs='android:allowBackup="false"', components=SERVICE, features=""):
    perms = "".join(f'<uses-permission android:name="{p}"/>' for p in permissions)
    return (f'<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.gaint.academy">{perms}{features}'
            f'<application {app_attrs}>{components}</application></manifest>')


class ManifestAuditTests(unittest.TestCase):
    def run_audit(self, text, release=False):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "AndroidManifest.xml"
            path.write_text(text)
            return audit_module.audit(path, release=release)

    def test_reviewed_manifest_passes(self):
        components = SERVICE + ('<activity android:name=".MainActivity" android:exported="true"/>'
                                '<receiver android:name="com.google.firebase.iid.FirebaseInstanceIdReceiver" android:exported="true" android:permission="com.google.android.c2dm.permission.SEND"/>'
                                '<receiver android:name="internal.Receiver" android:exported="false"/>')
        result = self.run_audit(manifest(("android.permission.INTERNET", "android.permission.USE_BIOMETRIC", "android.permission.NFC"),
                                         components=components,
                                         features='<uses-feature android:name="android.hardware.camera" android:required="false"/>'), release=True)
        self.assertEqual(result["errors"], [])
        self.assertFalse(result["background_location"])
        self.assertEqual({c["name"] for c in result["exported"]}, {"com.gaint.academy.MainActivity", "com.google.firebase.iid.FirebaseInstanceIdReceiver"})

    def test_unreviewed_and_forbidden_permissions_fail(self):
        result = self.run_audit(manifest(("android.permission.INTERNET", "android.permission.READ_CONTACTS", "android.permission.ACCESS_BACKGROUND_LOCATION", "com.example.NEW")))
        self.assertTrue(result["background_location"])
        self.assertIn("Forbidden permission requested: android.permission.READ_CONTACTS", result["errors"])
        self.assertIn("Forbidden permission requested: android.permission.ACCESS_BACKGROUND_LOCATION", result["errors"])
        self.assertIn("Unreviewed permission requested: com.example.NEW", result["errors"])

    def test_unprotected_exported_components_fail_including_implicit_export(self):
        components = SERVICE + ('<receiver android:name="com.vendor.OpenReceiver" android:exported="true"/>'
                                '<activity android:name="com.vendor.Implicit"><intent-filter><action android:name="x"/></intent-filter></activity>')
        errors = self.run_audit(manifest(components=components))["errors"]
        self.assertIn("Exported receiver without protecting permission: com.vendor.OpenReceiver", errors)
        self.assertIn("Exported activity without protecting permission: com.vendor.Implicit", errors)

    def test_insecure_application_flags_fail(self):
        errors = self.run_audit(manifest(app_attrs='android:allowBackup="true" android:usesCleartextTraffic="true" android:debuggable="true"'), release=True)["errors"]
        self.assertIn("android:allowBackup must be false", errors)
        self.assertIn("Cleartext traffic must not be enabled", errors)
        self.assertIn("Release manifest must not be debuggable", errors)
        self.assertEqual(self.run_audit(manifest(app_attrs='android:allowBackup="false" android:debuggable="true"'))["errors"], [])

    def test_tracking_service_and_optional_hardware_are_enforced(self):
        errors = self.run_audit(manifest(components='<service android:name="com.gaint.academy.BackgroundTrackingService" android:exported="true" android:foregroundServiceType="location"/>',
                                         features='<uses-feature android:name="android.hardware.camera"/>'))["errors"]
        self.assertIn("BackgroundTrackingService must be private with foregroundServiceType=location", errors)
        self.assertIn("Hardware feature must be optional: android.hardware.camera", errors)
        self.assertIn("BackgroundTrackingService missing from merged manifest", self.run_audit(manifest(components=""))["errors"])


if __name__ == "__main__":
    unittest.main()
