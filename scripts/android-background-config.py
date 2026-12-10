"""Configure the private location foreground service and pinned HTTPS API origin."""
import argparse
from pathlib import Path
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ANDROID = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ANDROID)


def configure(project, origin):
    url = urlsplit(origin)
    if url.scheme != "https" or not url.hostname or url.username or url.password or url.query or url.fragment or url.path not in ("", "/") or any(ord(char)<=32 for char in origin) or url.port == 0:
        raise ValueError("Background tracking requires an HTTPS API origin without credentials, path, query or fragment")
    manifest_path = project / "android/app/src/main/AndroidManifest.xml"
    tree = ET.parse(manifest_path)
    root = tree.getroot()
    attr = lambda name: "{" + ANDROID + "}" + name
    for permission in ("INTERNET", "CAMERA", "FOREGROUND_SERVICE", "FOREGROUND_SERVICE_LOCATION", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "POST_NOTIFICATIONS", "USE_BIOMETRIC"):
        value = "android.permission." + permission
        if not any(node.get(attr("name")) == value for node in root.findall("uses-permission")):
            ET.SubElement(root, "uses-permission", {attr("name"): value})
    # Camera QR and fingerprint unlock are optional: devices without them must still install.
    for feature in ("android.hardware.camera", "android.hardware.fingerprint"):
        node = next((item for item in root.findall("uses-feature") if item.get(attr("name")) == feature), None)
        if node is None:
            node = ET.SubElement(root, "uses-feature", {attr("name"): feature})
        node.set(attr("required"), "false")
    application = root.find("application")
    if application is None:
        raise ValueError("Android application manifest missing")
    application.set(attr("allowBackup"), "false")
    application.set(attr("usesCleartextTraffic"), "false")
    name = "com.gaint.academy.BackgroundTrackingService"
    service = next((node for node in application.findall("service") if node.get(attr("name")) == name), None)
    if service is None:
        service = ET.SubElement(application, "service", {attr("name"): name})
    service.attrib.update({attr("exported"): "false", attr("foregroundServiceType"): "location", attr("stopWithTask"): "true"})
    activity = next(node for node in application.findall("activity") if node.get(attr("name"), "").endswith("MainActivity"))
    for host in ("inbox", "documents", "exams"):
        intent = ET.SubElement(activity, "intent-filter")
        ET.SubElement(intent, "action", {attr("name"): "android.intent.action.VIEW"})
        for category in ("DEFAULT", "BROWSABLE"):
            ET.SubElement(intent, "category", {attr("name"): "android.intent.category." + category})
        ET.SubElement(intent, "data", {attr("scheme"): "gaintacademy", attr("host"): host})
    meta_name="com.google.firebase.messaging.default_notification_channel_id"
    meta=next((node for node in application.findall("meta-data") if node.get(attr("name"))==meta_name),None)
    if meta is None:meta=ET.SubElement(application,"meta-data",{attr("name"):meta_name})
    meta.set(attr("value"),"academy_updates")
    root.remove(application)
    root.append(application)
    tree.write(manifest_path, encoding="utf-8", xml_declaration=True)
    strings_path = project / "android/app/src/main/res/values/strings.xml"
    strings = ET.parse(strings_path)
    element = next((node for node in strings.getroot().findall("string") if node.get("name") == "academy_api_origin"), None)
    if element is None:
        element = ET.SubElement(strings.getroot(), "string", {"name": "academy_api_origin", "translatable": "false"})
    element.text = origin.rstrip("/")
    strings.write(strings_path, encoding="utf-8", xml_declaration=True)
    # Use a narrow private-cache path for the native document viewer.
    paths_file = project / "android/app/src/main/res/xml/file_paths.xml"
    paths_file.parent.mkdir(parents=True, exist_ok=True)
    paths = ET.parse(paths_file) if paths_file.exists() else ET.ElementTree(ET.Element("paths"))
    cache = next((node for node in paths.getroot().findall("cache-path") if node.get("name") == "academy_documents"), None)
    if cache is None:
        cache = ET.SubElement(paths.getroot(), "cache-path", {"name": "academy_documents"})
    cache.set("path", "academy_downloads/")
    paths.write(paths_file, encoding="utf-8", xml_declaration=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("origin")
    args = parser.parse_args()
    configure(args.project, args.origin)
