#!/usr/bin/env python3
"""Configure release signing only from explicitly supplied environment variables."""
import os
import sys
from pathlib import Path

names = ("GAINT_KEYSTORE", "GAINT_KEYSTORE_PASSWORD", "GAINT_KEY_ALIAS", "GAINT_KEY_PASSWORD")
present = [bool(os.environ.get(name)) for name in names]
if any(present) and not all(present):
    raise SystemExit("Incomplete signing configuration")
if all(present):
    if not Path(os.environ["GAINT_KEYSTORE"]).is_absolute() or not Path(os.environ["GAINT_KEYSTORE"]).is_file():
        raise SystemExit("Signing keystore must be an existing absolute path")
    path = Path(sys.argv[1])
    with path.open("a") as out:
        out.write("""
android {
    signingConfigs {
        authorizedRelease {
            storeFile file(System.getenv("GAINT_KEYSTORE"))
            storePassword System.getenv("GAINT_KEYSTORE_PASSWORD")
            keyAlias System.getenv("GAINT_KEY_ALIAS")
            keyPassword System.getenv("GAINT_KEY_PASSWORD")
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.authorizedRelease
            debuggable false
        }
    }
}
""")
else:
    print("No signing credentials supplied; unsigned release artifacts only")
