import os
import secrets
import tempfile
import atexit
import sys

# Set before application imports; never use an existing application database.
_test_dir = tempfile.TemporaryDirectory(prefix="gaint-tests-")
def _cleanup_test_database():
    # Windows cannot remove SQLite files while pooled connections are open.
    database = sys.modules.get("app.database")
    if database is not None:
        database.engine.dispose()
    _test_dir.cleanup()

atexit.register(_cleanup_test_database)
if os.environ.get("ACADEMY_TEST_POSTGRES"):
    from sqlalchemy.engine import make_url
    url=make_url(os.environ["ACADEMY_TEST_POSTGRES"])
    if url.get_backend_name()!="postgresql" or url.host not in ("127.0.0.1","localhost") or not (url.database or "").startswith("gaint_test_"):
        raise RuntimeError("Only dedicated local gaint_test_ PostgreSQL databases are allowed")
    os.environ["DATABASE_URL"]=os.environ["ACADEMY_TEST_POSTGRES"]
else:
    os.environ["DATABASE_URL"] = "sqlite:///" + _test_dir.name + "/test.db"
os.environ["SECRET_KEY"] = secrets.token_hex(32)
os.environ["ENABLE_DEMO_SEED"] = "true"
os.environ["AUTH_TEST_MODE"] = "true"
