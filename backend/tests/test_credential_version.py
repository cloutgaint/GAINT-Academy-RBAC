from app.security import credential_version
from types import SimpleNamespace

def test_credential_version_changes_with_password():
    user=SimpleNamespace(password_hash="old-hash")
    old=credential_version(user)
    assert old==credential_version(user)
    user.password_hash="new-hash"
    assert old!=credential_version(user)
