#!/usr/bin/env python3
"""Apply and verify authoritative Android release metadata in a generated project."""
import json
import re
import sys
from pathlib import Path

project = Path(sys.argv[1])
manifest = json.loads(Path(sys.argv[2]).read_text())
gradle = project / "android/app/build.gradle"
text = gradle.read_text()

def replace(pattern, value, label):
    global text
    text, count = re.subn(pattern, value, text, count=1)
    if count != 1:
        raise SystemExit(f"Unable to configure {label}")

replace(r'applicationId\s+"[^"]+"', f'applicationId "{manifest["applicationId"]}"', "application ID")
replace(r"versionCode\s+\d+", f'versionCode {int(manifest["versionCode"])}', "version code")
replace(r'versionName\s+"[^"]+"', f'versionName "{manifest["versionName"]}"', "version name")
gradle.write_text(text)

strings = project / "android/app/src/main/res/values/strings.xml"
value = strings.read_text()
value = re.sub(r'(<string name="app_name">).*?(</string>)', rf'\1{manifest["applicationName"]}\2', value)
value = re.sub(r'(<string name="title_activity_main">).*?(</string>)', rf'\1{manifest["applicationName"]}\2', value)
strings.write_text(value)

print(f'{manifest["applicationId"]} {manifest["versionName"]} ({manifest["versionCode"]})')
