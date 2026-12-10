import importlib.util
from pathlib import Path
import tempfile
import unittest
import xml.etree.ElementTree as ET

spec=importlib.util.spec_from_file_location("background_config",Path(__file__).resolve().parents[1]/"android-background-config.py")
config=importlib.util.module_from_spec(spec)
spec.loader.exec_module(config)


class AndroidBackgroundConfigTests(unittest.TestCase):
    def test_private_visible_service_https_origin_and_idempotent_configuration(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            manifest=root/"android/app/src/main/AndroidManifest.xml"
            strings=root/"android/app/src/main/res/values/strings.xml"
            strings.parent.mkdir(parents=True)
            manifest.write_text('<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application/></manifest>')
            strings.write_text('<resources><string name="app_name">GAINT</string></resources>')
            config.configure(root,"https://academy.example.test/")
            config.configure(root,"https://academy.example.test/")
            attr=lambda key:"{"+config.ANDROID+"}"+key
            document=ET.parse(manifest).getroot()
            self.assertEqual(document.find("application").get(attr("allowBackup")),"false")
            self.assertEqual(list(document)[-1].tag,"application")
            services=document.findall("application/service")
            self.assertEqual(len(services),1)
            self.assertEqual(services[0].get(attr("exported")),"false")
            self.assertEqual(services[0].get(attr("stopWithTask")),"true")
            self.assertEqual(services[0].get(attr("foregroundServiceType")),"location")
            permissions=[node.get(attr("name")) for node in document.findall("uses-permission")]
            self.assertEqual(len(permissions),len(set(permissions)))
            self.assertIn("android.permission.FOREGROUND_SERVICE_LOCATION",permissions)
            self.assertNotIn("android.permission.ACCESS_BACKGROUND_LOCATION",permissions)
            self.assertIn("android.permission.CAMERA",permissions)
            self.assertIn("android.permission.USE_BIOMETRIC",permissions)
            features={node.get(attr("name")):node.get(attr("required")) for node in document.findall("uses-feature")}
            self.assertEqual(len(document.findall("uses-feature")),len(features))
            self.assertEqual(features,{"android.hardware.camera":"false","android.hardware.fingerprint":"false"})
            cache=ET.parse(root/"android/app/src/main/res/xml/file_paths.xml").getroot().find("cache-path[@name='academy_documents']")
            self.assertEqual(cache.get("path"),"academy_downloads/")
            origins=ET.parse(strings).getroot().findall("string[@name='academy_api_origin']")
            self.assertEqual(len(origins),1)
            self.assertEqual(origins[0].text,"https://academy.example.test")

    def test_insecure_or_credential_bearing_origins_are_rejected_before_file_access(self):
        for url in ("http://example.test","https://user:secret@example.test","https://example.test/api","https://example.test/?token=secret","https://example.test/#fragment"):
            with self.subTest(url=url),self.assertRaises(ValueError):
                config.configure(Path("does-not-exist"),url)


if __name__=="__main__":
    unittest.main()
