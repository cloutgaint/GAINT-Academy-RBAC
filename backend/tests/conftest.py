import os
import secrets
import tempfile
import atexit

# Set before application imports; never use an existing application database.
_test_dir = tempfile.TemporaryDirectory(prefix="gaint-tests-")
atexit.register(_test_dir.cleanup)
os.environ["DATABASE_URL"] = "sqlite:///" + _test_dir.name + "/test.db"
os.environ["SECRET_KEY"] = secrets.token_hex(32)
os.environ["ENABLE_DEMO_SEED"] = "true"
