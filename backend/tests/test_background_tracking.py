from fastapi.testclient import TestClient
from app.main import app
from test_academic_workflows import scenario, PASSWORD


def test_tracking_requires_live_student_and_guardian_consent(scenario):
    _, _, users, _ = scenario
    with TestClient(app) as client:
        headers = {}
        for role in ("student", "parent", "other", "outsider", "teacher"):
            response = client.post("/api/v1/auth/login", json={"email":users[role][1],"password":PASSWORD})
            assert response.status_code == 200
            headers[role] = {"Authorization":"Bearer " + response.json()["access_token"]}
        policy = "/api/v1/location/tracking-policy"
        consent = f"/api/v1/transport/students/{users['student'][0]}/consent"
        assert client.get(policy).status_code == 401
        for role in ("parent", "outsider", "teacher"):
            assert client.get(policy, headers=headers[role]).status_code == 403
        assert client.get(policy, headers=headers["student"]).status_code == 403
        assert client.put(consent, headers=headers["student"], json={"enabled":True}).status_code == 200
        assert client.get(policy, headers=headers["student"]).status_code == 403
        assert client.put(consent, headers=headers["other"], json={"enabled":True}).status_code == 403
        assert client.put(consent, headers=headers["outsider"], json={"enabled":True}).status_code == 403
        assert client.put(consent, headers=headers["parent"], json={"enabled":True}).status_code == 200
        response = client.get(policy, headers=headers["student"])
        assert response.status_code == 200
        assert response.headers["cache-control"] == "no-store"
        data = response.json()
        assert data["student_id"] == users["student"][0]
        assert 0 < data["max_session_seconds"] <= 3600
        assert data["min_interval_seconds"] == 30
        assert set(data["contexts"]) == {"TRANSPORT","SCHOOL_HOURS","FIELD_TRIP"}
        position = {"latitude":17,"longitude":78,"accuracy":10,"tracking_context":"TRANSPORT"}
        assert client.post("/api/v1/location/update",headers=headers["student"],json=position).status_code == 200
        assert client.put(consent, headers=headers["parent"], json={"enabled":False}).status_code == 200
        assert client.get(policy, headers=headers["student"]).status_code == 403
        assert client.post("/api/v1/location/update",headers=headers["student"],json=position).status_code == 403
        # The native session may never outlive the effective guardian grant.
        from datetime import timedelta
        from sqlalchemy import select
        from app.database import SessionLocal
        from app.transport import TrackingConsent, now
        with SessionLocal() as db:
            grant=db.scalar(select(TrackingConsent).where(TrackingConsent.student_id==users["student"][0],TrackingConsent.actor_id==users["parent"][0]))
            grant.expires_at=now()+timedelta(seconds=120)
            db.commit()
        response=client.get(policy,headers=headers["student"])
        assert response.status_code==200
        assert 0 < response.json()["max_session_seconds"] <= 120
        with SessionLocal() as db:
            grant=db.scalar(select(TrackingConsent).where(TrackingConsent.student_id==users["student"][0],TrackingConsent.actor_id==users["parent"][0]))
            grant.expires_at=now()-timedelta(seconds=1)
            db.commit()
        assert client.get(policy,headers=headers["student"]).status_code==403
