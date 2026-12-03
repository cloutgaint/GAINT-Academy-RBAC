import hashlib,hmac
from app.gateway import valid_signature
def test_webhook_signature():
    raw=b'{"event":"payment.captured"}'
    sig=hmac.new(b"test-secret",raw,hashlib.sha256).hexdigest()
    assert valid_signature(raw,sig,"test-secret")
    assert not valid_signature(raw+b" ",sig,"test-secret")
    assert not valid_signature(raw,sig,"")
    assert not valid_signature(raw,"invalid","test-secret")
