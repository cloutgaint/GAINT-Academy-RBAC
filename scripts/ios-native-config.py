import pathlib
import plistlib
import re
import sys
import uuid
import xml.etree.ElementTree as ET

root = pathlib.Path(sys.argv[1]) / "ios/App"
app = root / "App"
plist = app / "Info.plist"
with plist.open("rb") as f:
    data = plistlib.load(f)
data.update({
    "AcademyAPIOrigin": sys.argv[2],
    "NSLocationWhenInUseUsageDescription": "Share location during an authorized school activity or bus trip.",
    "NSLocationAlwaysAndWhenInUseUsageDescription": "Continue explicitly authorized school location sharing while the app is in the background.",
    "NSCameraUsageDescription": "Scan school QR codes and capture authorized documents.",
    "NSPhotoLibraryUsageDescription": "Select documents and images for school activities.",
    "NSPhotoLibraryAddUsageDescription": "Save requested school images.",
    "NSFaceIDUsageDescription": "Use Face ID to unlock your encrypted GAINT Academy session.",
})
data.setdefault("CFBundleURLTypes", []).append({"CFBundleURLName": "com.gaint.academy.inbox", "CFBundleURLSchemes": ["gaintacademy"]})
data["UIBackgroundModes"] = sorted(set(data.get("UIBackgroundModes", []) + ["location"]))
with plist.open("wb") as f:
    plistlib.dump(data, f)
story = app / "Base.lproj/Main.storyboard"
tree = ET.parse(story)
controllers = [v for v in tree.iter("viewController") if v.get("customClass") == "CAPBridgeViewController"]
if len(controllers) != 1:
    raise RuntimeError("Expected one Capacitor bridge controller")
controllers[0].set("customClass", "AcademyBridgeViewController")
controllers[0].set("customModule", "App")
controllers[0].set("customModuleProvider", "target")
tree.write(story, encoding="utf-8", xml_declaration=True)
project = root / "App.xcodeproj/project.pbxproj"
s = project.read_text()
# Newer Xcode synchronized groups automatically include Swift files.
if "PBXFileSystemSynchronizedRootGroup" not in s:
    for file in sorted(app.glob("Academy*.swift")):
        ref, build = (uuid.uuid4().hex[:24].upper() for _ in range(2))
        name = file.name
        for marker, line in [
            ("/* Begin PBXBuildFile section */", f"\n\t\t{build} /* {name} in Sources */ = {{isa = PBXBuildFile; fileRef = {ref}; }};"),
            ("/* Begin PBXFileReference section */", f"\n\t\t{ref} /* {name} */ = {{isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = {name}; sourceTree = \"<group>\"; }};"),
        ]:
            if marker not in s:
                raise RuntimeError("Unsupported Xcode project structure")
            s = s.replace(marker, marker + line, 1)
        s, n = re.subn(r'(children = \([^)]*?)([^\n]*AppDelegate.swift[^\n]*\n)', lambda m: m[1] + f"{ref} /* {name} */,\n" + m[2], s, count=1)
        if n != 1:
            raise RuntimeError("App source group missing")
        s, n = re.subn(r'(files = \([^)]*?)([^\n]*AppDelegate.swift in Sources[^\n]*\n)', lambda m: m[1] + f"{build} /* {name} in Sources */,\n" + m[2], s, count=1)
        if n != 1:
            raise RuntimeError("App sources phase missing")
    project.write_text(s)

# Capacitor forwards APNs callbacks through NotificationCenter.
delegate = app / "AppDelegate.swift"
source = delegate.read_text()
callbacks = """
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }
"""
if "didRegisterForRemoteNotificationsWithDeviceToken" not in source:
    index = source.rfind("}")
    if index < 0:
        raise RuntimeError("Invalid AppDelegate")
    delegate.write_text(source[:index] + callbacks + source[index:])

# Signing profiles must authorize the requested APNs environment.
entitlements = app / "Academy.entitlements"
with entitlements.open("wb") as f:
    plistlib.dump({"aps-environment": "$(ACADEMY_APS_ENVIRONMENT)"}, f)
s = project.read_text()
s, count = re.subn(r'(PRODUCT_BUNDLE_IDENTIFIER\s*=\s*[^;]+;)', r'\1\n\t\t\t\tCODE_SIGN_ENTITLEMENTS = App/Academy.entitlements;\n\t\t\t\tACADEMY_APS_ENVIRONMENT = development;', s)
if not count:
    raise RuntimeError("App signing settings missing")
project.write_text(s)
