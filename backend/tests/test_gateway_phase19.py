import hashlib
import hmac
from datetime import date
from fastapi.testclient import TestClient
from app.main import app
from app import gateway
from test_academic_workflows import scenario, PASSWORD

def test_gateway_partial_capture_refresh_and_scope(scenario, monkeypatch):
    _,_,users,tag=scenario
    monkeypatch.setenv("RAZORPAY_KEY_ID","rzp_test_example")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET","test-secret")
    monkeypatch.setenv("RAZORPAY_MODE","test")
    oid="order_"+tag
    pid="pay_"+tag
    payment={"id":pid,"order_id":oid,"amount":2500,"currency":"INR","status":"captured"}
    def provider(path,payload=None):
        if path=="orders":
            assert payload["amount"]==2500
            # Razorpay echoes the order amount and currency; the gateway verifies both.
            return {"id":oid,"amount":payload["amount"],"currency":payload["currency"],"status":"created"}
        if path=="orders/"+oid+"/payments":return {"items":[payment]}
        if path=="payments/"+pid:return payment
        raise AssertionError(path)
    monkeypatch.setattr(gateway,"gateway",provider)
    with TestClient(app) as c:
        headers={}
        for role in ("admin","student","parent","other","outsider"):
            r=c.post("/api/v1/auth/login",json={"email":users[role][1],"password":PASSWORD})
            assert r.status_code==200,r.text
            headers[role]={"Authorization":"Bearer "+r.json()["access_token"]}
        r=c.post("/api/v1/finance/invoices",headers=headers["admin"],json={"student_id":users["student"][0],"title":"Gateway test","amount_paise":10000,"due_date":date.today().isoformat()})
        assert r.status_code==201,r.text
        root="/api/v1/gateway/invoices/"+str(r.json()["id"])
        assert c.post(root+"/order",headers=headers["other"],json={"amount_paise":2500}).status_code==403
        assert c.post(root+"/order",headers=headers["student"],json={"amount_paise":10001}).status_code==409
        assert c.post(root+"/order",headers=headers["student"],json={"amount_paise":2500}).status_code==200
        body={"order_id":oid,"payment_id":pid,"signature":"0"*64}
        assert c.post(root+"/confirm",headers=headers["student"],json=body).status_code==401
        body["signature"]=hmac.new(b"test-secret",(oid+"|"+pid).encode(),hashlib.sha256).hexdigest()
        for _ in range(2):
            r=c.post(root+"/confirm",headers=headers["student"],json=body)
            assert r.status_code==200,r.text
            assert r.json()["status"]=="Partial"
        r=c.post(root+"/refresh",headers=headers["parent"])
        assert r.status_code==200,r.text
        assert r.json()["outstanding_paise"]==7500
        r=c.get(root+"/transactions",headers=headers["parent"])
        assert r.status_code==200,r.text
        assert len(r.json())==1
        assert c.get(root+"/transactions",headers=headers["outsider"]).status_code==404
