from fastapi.testclient import TestClient
from app.main import app
from app.seed import DEMO_PASSWORD
from datetime import datetime,timezone,timedelta
from uuid import uuid4

def test_communication_lifecycle():
    with TestClient(app) as c:
        def login(role):
            r=c.post("/api/v1/auth/login",json={"email":role+"@gaintacademy.com","password":DEMO_PASSWORD})
            assert r.status_code==200,r.text
            return {"Authorization":"Bearer "+r.json()["access_token"]}
        admin,student,teacher=map(login,["admin","student","teacher"])
        root="/api/v1/communication"
        people=c.get(root+"/recipients",headers=admin).json()
        sid=next(x["id"] for x in people if x["role"]=="Student")
        title=uuid4().hex
        p={"title":title,"body":"Test","recipient_ids":[sid]}
        r=c.post(root+"/messages",headers=admin,json=p)
        assert r.status_code==201,r.text
        mid=r.json()["id"]
        assert any(x["id"]==mid for x in c.get(root+"/inbox",headers=student).json())
        assert not any(x["id"]==mid for x in c.get(root+"/inbox",headers=teacher).json())
        assert c.put(root+f"/inbox/{mid}/read",headers=teacher).status_code==404
        assert c.put(root+f"/inbox/{mid}/read",headers=student).status_code==200
        assert c.post(root+"/messages",headers=student,json=p).status_code==403
        assert c.post(root+"/messages",headers=teacher,json={**p,"roles":["Student"]}).status_code==403
        r=c.post(root+"/messages",headers=admin,json={**p,"scheduled_at":(datetime.now(timezone.utc)+timedelta(days=1)).isoformat()})
        assert r.status_code==201,r.text
        assert not any(x["id"]==r.json()["id"] for x in c.get(root+"/inbox",headers=student).json())
        assert c.put(root+"/preferences",headers=student,json={"email":True}).status_code==200
        assert c.get(root+"/preferences",headers=student).json()["email"]
        r=c.post(root+"/messages",headers=admin,json={**p,"channels":["email"]})
        assert r.status_code==201,r.text
        from app.communication_worker import run_once
        from app.database import SessionLocal
        run_once(SessionLocal,lambda db,d,m,u: "Sent")
        sent=c.get(root+"/sent",headers=admin).json()
        assert any(x["id"]==r.json()["id"] and {"channel":"email","status":"Sent"} in x["delivery"] for x in sent)
