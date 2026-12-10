from datetime import date, timedelta
from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.models import User
from test_academic_workflows import scenario, PASSWORD

def test_finance_lifecycle(scenario):
    _,gid,users,tag=scenario
    with TestClient(app) as c:
        headers={}
        for role,(_,email) in users.items():
            r=c.post("/api/v1/auth/login",json={"email":email,"password":PASSWORD})
            assert r.status_code==200,r.text
            headers[role]={"Authorization":"Bearer "+r.json()["access_token"]}
        def call(method,path,body=None,role="accounts",status=200):
            r=c.request(method,"/api/v1/finance"+path,json=body,headers=headers[role])
            assert r.status_code==status,r.text
            return r.json()
        sid=call("POST","/structures",{"code":tag,"name":"Tuition","amount_paise":100000,"installments":2,"late_fee_paise_per_day":100},status=201)["id"]
        call("POST","/structure-allocations",{"structure_id":sid,"group_id":gid},status=201)
        bulk={"structure_id":sid,"group_id":gid,"first_due_date":(date.today()+timedelta(days=5)).isoformat()}
        assert call("POST","/bulk-generate",bulk,status=201)["generated"]==2
        assert call("POST","/bulk-generate",bulk,status=201)["generated"]==0
        i=next(x for x in call("GET","/invoices") if x["student_id"]==users["student"][0])
        path="/invoices/"+str(i["id"])
        assert len(i["installments"])==2
        assert call("GET",path+"/balance",role="parent")["outstanding_paise"]==100000
        call("GET",path+"/balance",role="other",status=404)
        call("GET",path+"/balance",role="outsider",status=404)
        call("POST",path+"/adjustments",{"kind":"Scholarship","amount_paise":10000,"reason":"Award"},status=201)
        p={"amount_paise":40000,"reference":tag+"-payment","method":"Bank"}
        pid=call("POST",path+"/payments",p,status=201)["id"]
        call("POST",path+"/payments",p,status=409)
        assert call("GET",path+"/balance")["outstanding_paise"]==50000
        call("POST",path+"/payments",{**p,"amount_paise":50001,"reference":tag+"-excess"},status=409)
        r=c.get(f"/api/v1/finance/payments/{pid}/receipt.pdf",headers=headers["accounts"])
        assert r.status_code==200 and r.content.startswith(b"%PDF")
        rid=call("POST","/refunds",{"payment_id":pid,"amount_paise":5000,"reason":"Correction"},status=201)["id"]
        call("PUT",f"/refunds/{rid}",{"status":"Approved"},status=403)
        call("PUT",f"/refunds/{rid}",{"status":"Approved"},role="admin")
        call("PUT",f"/refunds/{rid}",{"status":"Completed","reference":"verified-"+tag})
        assert call("GET",path+"/balance")["outstanding_paise"]==55000
        assert call("POST","/reconcile",{"statement_reference":tag,"payment_references":[p["reference"],"unknown"]},status=201)["matched"]==1
        assert call("GET","/reports/summary")["net_outstanding_paise"]==155000


def test_phase5d_signature_rejects_tampering():
    import hashlib,hmac
    from app.gateway import valid_signature
    raw=b"order_test|pay_test"
    signature=hmac.new(b"test-secret",raw,hashlib.sha256).hexdigest()
    assert valid_signature(raw,signature,"test-secret")
    assert not valid_signature(raw+b"x",signature,"test-secret")
    assert not valid_signature(raw,signature,"wrong-secret")
    assert not valid_signature(raw,"","test-secret")
