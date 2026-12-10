import hashlib,hmac
from app.gateway import valid_signature
def test_webhook_signature():
    raw=b'{"event":"payment.captured"}'
    sig=hmac.new(b"test-secret",raw,hashlib.sha256).hexdigest()
    assert valid_signature(raw,sig,"test-secret")
    assert not valid_signature(raw+b" ",sig,"test-secret")
    assert not valid_signature(raw,sig,"")
    assert not valid_signature(raw,"invalid","test-secret")


import json
import pytest
from fastapi.testclient import TestClient
from app.main import app

@pytest.mark.parametrize("payload",[[],None,{"event":"payment.captured","payload":None},{"event":"payment.captured","payload":{"payment":{"entity":{"order_id":[]}}}}])
def test_signed_malformed_webhook_rejected(monkeypatch,payload):
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET","test-secret")
    raw=json.dumps(payload).encode()
    sig=hmac.new(b"test-secret",raw,hashlib.sha256).hexdigest()
    assert TestClient(app).post("/api/v1/gateway/webhook",content=raw,headers={"X-Razorpay-Signature":sig}).status_code==400

def test_oversized_webhook_rejected(monkeypatch):
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET","test-secret")
    assert TestClient(app).post("/api/v1/gateway/webhook",content=b"x"*262145).status_code==413

def test_signature_non_ascii_rejected():
    assert not valid_signature(b"test","é"*64,"test-secret")
