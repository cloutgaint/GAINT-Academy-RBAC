from datetime import date
from fastapi.testclient import TestClient
from app.main import app
from app.seed import DEMO_USERS, DEMO_PASSWORD

def test_hr_dashboard_live_and_permission_filtered():
    emails={role:email for email,_,role in DEMO_USERS}
    with TestClient(app) as c:
        def login(role):
            r=c.post("/api/v1/auth/login",json={"email":emails[role],"password":DEMO_PASSWORD})
            assert r.status_code==200,r.text
            return {"Authorization":"Bearer "+r.json()["access_token"]}
        h=login("HR")
        r=c.get("/api/v1/dashboard",headers=h)
        assert r.status_code==200,r.text
        data=r.json()
        assert data["type"]=="hr"
        assert data["as_of"]==date.today().isoformat()
        cards={x["label"]:x for x in data["cards"]}
        report=c.get("/api/v1/hr/reports",headers=h)
        assert report.status_code==200,report.text
        assert cards["Active employees"]["value"]==report.json()["active_employees"]
        assert len(data["sections"]["attendance"])==7
        assert data["sections"]["attendance"][-1]["day"]==data["as_of"]
        assert all(x["page"] in data["quick_actions"] for x in data["cards"])
        assert c.get("/api/v1/dashboard",headers=login("Student")).json()["type"]!="hr"
        assert c.get("/api/v1/dashboard").status_code==401
