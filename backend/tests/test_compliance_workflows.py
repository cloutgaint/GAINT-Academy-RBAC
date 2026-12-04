from fastapi.testclient import TestClient
from app.main import app
from app.seed import DEMO_PASSWORD
from uuid import uuid4

def test_compliance_workflow():
    with TestClient(app) as c:
        def login(role):
            r=c.post("/api/v1/auth/login",json={"email":role+"@gaintacademy.com","password":DEMO_PASSWORD})
            assert r.status_code==200,r.text
            return {"Authorization":"Bearer "+r.json()["access_token"]}
        admin,auditor,student=map(login,["admin","auditor","student"])
        root="/api/v1/compliance"
        p={"code":uuid4().hex,"title":"Access review","framework":"Internal","requirement":"Review access"}
        r=c.post(root+"/controls",json=p,headers=admin)
        assert r.status_code==201,r.text
        cid=r.json()["id"]
        assert c.post(root+"/controls",json=p,headers=auditor).status_code==403
        assert c.get(root+"/controls",headers=student).status_code==403
        assert any(x["id"]==cid for x in c.get(root+"/controls",headers=auditor).json())
        assert c.put(root+f"/controls/{cid}",json={"status":"Compliant"},headers=admin).status_code==409
        r=c.get(root+"/report.pdf",headers=auditor)
        assert r.status_code==200 and r.content.startswith(b"%PDF")
        r=c.post(root+"/integrity/seal",headers=admin)
        assert r.status_code==200 and r.json()["valid"]
        assert c.get(root+"/integrity",headers=auditor).json()["valid"]
