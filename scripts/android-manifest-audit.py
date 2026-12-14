"""Audit the Gradle-merged Android manifest (after every library manifest is merged).

Fails on any permission that is not explicitly justified, on permissions Google
Play restricts and the app does not use, on exported components without an
approved reason or protecting permission, and on insecure application flags.
Writes a JSON report so Play Data Safety and permission declarations can be
reviewed against what the APK actually requests.
"""
import argparse
import json
import sys
from pathlib import Path
import xml.etree.ElementTree as ET

A = "{http://schemas.android.com/apk/res/android}"

# permission -> (source, purpose). Anything not listed fails the audit.
ALLOWED_PERMISSIONS = {
    "android.permission.INTERNET": ("app", "API access"),
    "android.permission.ACCESS_NETWORK_STATE": ("app/@capacitor/network, WorkManager", "Offline detection and sync constraints"),
    "android.permission.CAMERA": ("app", "Document capture and QR scanning"),
    "android.permission.ACCESS_COARSE_LOCATION": ("app", "Consented transport/safety location"),
    "android.permission.ACCESS_FINE_LOCATION": ("app", "Consented transport/safety location"),
    "android.permission.FOREGROUND_SERVICE": ("app", "Visible location sharing service"),
    "android.permission.FOREGROUND_SERVICE_LOCATION": ("app", "Visible location sharing service type"),
    "android.permission.POST_NOTIFICATIONS": ("app", "Notices and tracking notification"),
    "android.permission.USE_BIOMETRIC": ("app/androidx.biometric", "Fingerprint unlock"),
    "android.permission.USE_FINGERPRINT": ("androidx.biometric", "Fingerprint unlock on API < 28"),
    "android.permission.WAKE_LOCK": ("WorkManager/Firebase", "Background sync and push delivery"),
    "android.permission.RECEIVE_BOOT_COMPLETED": ("WorkManager", "Reschedule pending sync after reboot"),
    "com.google.android.c2dm.permission.RECEIVE": ("Firebase Messaging", "Push notifications"),
    "android.permission.NFC": ("com.razorpay:standard-core", "Razorpay card checkout; Play declaration review"),
    "android.permission.READ_BASIC_PHONE_STATE": ("com.razorpay:core", "Razorpay fraud checks; Play declaration review"),
    "com.gaint.academy.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION": ("androidx.core", "Signature permission protecting non-exported dynamic receivers"),
}
# Play-restricted or highly sensitive permissions this app must never request.
FORBIDDEN_PERMISSIONS = {
    "android.permission.ACCESS_BACKGROUND_LOCATION", "android.permission.READ_SMS", "android.permission.RECEIVE_SMS",
    "android.permission.SEND_SMS", "android.permission.READ_CALL_LOG", "android.permission.READ_CONTACTS",
    "android.permission.READ_PHONE_STATE", "android.permission.READ_PHONE_NUMBERS", "android.permission.RECORD_AUDIO",
    "android.permission.READ_EXTERNAL_STORAGE", "android.permission.WRITE_EXTERNAL_STORAGE",
    "android.permission.MANAGE_EXTERNAL_STORAGE", "android.permission.QUERY_ALL_PACKAGES",
    "android.permission.REQUEST_INSTALL_PACKAGES", "android.permission.SYSTEM_ALERT_WINDOW",
    "android.permission.GET_ACCOUNTS", "android.permission.READ_MEDIA_IMAGES", "android.permission.READ_MEDIA_VIDEO",
}
# Exported components without a protecting permission must be listed here.
ALLOWED_EXPORTED = {
    "com.gaint.academy.MainActivity": "Launcher and verified deep links",
    "com.razorpay.DeeplinkActivity": "Razorpay UPI app return",
}
COMPONENTS = ("activity", "activity-alias", "service", "receiver", "provider")


def audit(manifest_path, release=False, package="com.gaint.academy"):
    root = ET.parse(manifest_path).getroot()
    errors, permissions, exported = [], {}, []
    for node in root.findall("uses-permission") + root.findall("uses-permission-sdk-23"):
        name = node.get(A + "name")
        if name in FORBIDDEN_PERMISSIONS:
            errors.append(f"Forbidden permission requested: {name}")
        elif name not in ALLOWED_PERMISSIONS:
            errors.append(f"Unreviewed permission requested: {name}")
        permissions[name] = ALLOWED_PERMISSIONS.get(name, ("unknown", "unreviewed"))
    for node in root.findall("uses-feature"):
        name = node.get(A + "name")
        if name in ("android.hardware.camera", "android.hardware.fingerprint") and node.get(A + "required") != "false":
            errors.append(f"Hardware feature must be optional: {name}")
    app = root.find("application")
    if app is None:
        return {"errors": ["Application element missing"], "permissions": {}, "exported": []}
    if app.get(A + "allowBackup") != "false":
        errors.append("android:allowBackup must be false")
    if app.get(A + "usesCleartextTraffic") == "true":
        errors.append("Cleartext traffic must not be enabled")
    if release and app.get(A + "debuggable") == "true":
        errors.append("Release manifest must not be debuggable")
    for node in app:
        if node.tag not in COMPONENTS:
            continue
        name = node.get(A + "name", "")
        if name.startswith("."):
            name = package + name
        flag = node.get(A + "exported")
        is_exported = flag == "true" or (flag is None and node.find("intent-filter") is not None)
        if not is_exported:
            continue
        protection = node.get(A + "permission") or (node.get(A + "readPermission") if node.tag == "provider" else None)
        exported.append({"type": node.tag, "name": name, "permission": protection})
        if not protection and name not in ALLOWED_EXPORTED:
            errors.append(f"Exported {node.tag} without protecting permission: {name}")
    service = next((n for n in app.findall("service") if n.get(A + "name") == f"{package}.BackgroundTrackingService"), None)
    if service is None:
        errors.append("BackgroundTrackingService missing from merged manifest")
    elif service.get(A + "exported") != "false" or service.get(A + "foregroundServiceType") != "location":
        errors.append("BackgroundTrackingService must be private with foregroundServiceType=location")
    return {
        "errors": errors,
        "permissions": {name: {"source": source, "purpose": purpose} for name, (source, purpose) in sorted(permissions.items())},
        "exported": exported,
        "background_location": "android.permission.ACCESS_BACKGROUND_LOCATION" in permissions,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path, help="Merged manifest, e.g. app/build/intermediates/merged_manifests/release/.../AndroidManifest.xml")
    parser.add_argument("--release", action="store_true")
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    result = audit(args.manifest, release=args.release)
    text = json.dumps(result, indent=2, sort_keys=True)
    if args.report:
        args.report.write_text(text + "\n")
    print(text)
    if result["errors"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
