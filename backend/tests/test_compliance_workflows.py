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

        dashboard=c.get("/api/v1/dashboard",headers=auditor)
        assert dashboard.status_code==200,dashboard.text
        assert dashboard.json()["type"]=="auditor"
        assert next(x["value"] for x in dashboard.json()["cards"] if x["label"]=="Compliance controls")>=1
        from datetime import date
        from base64 import b64encode
        r=c.post(root+"/evidence",headers=admin,json={"control_id":cid,"name":"Test evidence","content_base64":b64encode(b"%PDF-1.4 test").decode()})
        assert r.status_code==201,r.text
        eid=r.json()["id"]
        assert c.put(root+f"/evidence/{eid}",headers=admin,json={"status":"Verified","review":"Self review"}).status_code==403
        assert c.get(root+f"/evidence/{eid}/download",headers=auditor).content==b"%PDF-1.4 test"
        r=c.post(root+"/findings",headers=admin,json={"control_id":cid,"title":"Access gap","description":"Review required","likelihood":4,"impact":5,"owner":"Administrator","due":date.today().isoformat(),"corrective_action":"Review access"})
        assert r.status_code==201,r.text
        fid=r.json()["id"]
        assert c.put(root+f"/findings/{fid}",headers=admin,json={"status":"Closed","resolution":"Invalid transition"}).status_code==409
        assert c.put(root+f"/findings/{fid}",headers=admin,json={"status":"In progress","resolution":"Started"}).status_code==200
