#!/usr/bin/env python3
"""Export the production API contract without touching an application database."""
import json
import os
import sys
import tempfile
from pathlib import Path

with tempfile.TemporaryDirectory(prefix="gaint-openapi-") as folder:
    os.environ["DATABASE_URL"] = f"sqlite:///{folder}/schema.db"
    os.environ["ENABLE_DEMO_SEED"] = "false"
    os.environ.setdefault("SECRET_KEY", "openapi-export-only-secret-key-0000000000000000")
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
    from app.main import app
    from app.database import engine
    target = Path(sys.argv[1] if len(sys.argv) > 1 else "docs/openapi.json")
    try:
        target.write_text(json.dumps(app.openapi(), indent=2, sort_keys=True) + "\n")
        print(target)
    finally:
        engine.dispose()
