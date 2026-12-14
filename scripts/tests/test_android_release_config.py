import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

def test_release_metadata(tmp_path):
    app = tmp_path / "android/app"
    values = app / "src/main/res/values"
    values.mkdir(parents=True)
    (app / "build.gradle").write_text('applicationId "old"\nversionCode 1\nversionName "1.0"')
    (tmp_path / "android/variables.gradle").write_text("minSdkVersion = 23\ntargetSdkVersion = 35\ncompileSdkVersion = 35\n")
    (values / "strings.xml").write_text('<resources><string name="app_name">Old</string><string name="title_activity_main">Old</string></resources>')
    metadata = ROOT / "native-app/release.json"
    subprocess.run([sys.executable,str(ROOT / "scripts/android-release-config.py"),str(tmp_path),str(metadata)],check=True)
    data = json.loads(metadata.read_text())
    assert f'versionCode {data["versionCode"]}' in (app / "build.gradle").read_text()
    assert f'targetSdkVersion = {data["targetSdk"]}' in (tmp_path / "android/variables.gradle").read_text()
