from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.models import User
from test_academic_workflows import scenario, PASSWORD


def test_continuous_bus_policy_and_upload_are_operator_tenant_and_campus_scoped(scenario):
    _,_,users,tag=scenario
    with SessionLocal() as db:
        admin=db.get(User,users["admin"][0])
        for campus in (1,2):
            db.add(User(email=f"bus-campus-{campus}-{tag}@example.test",name="Bus operator",role="Campus Admin",tenant_id=admin.tenant_id,campus_id=campus,password_hash=admin.password_hash,is_active=True))
        db.commit()
    with TestClient(app) as client:
        def auth(email):
            response=client.post("/api/v1/auth/login",json={"email":email,"password":PASSWORD})
            assert response.status_code==200,response.text
            return {"Authorization":"Bearer "+response.json()["access_token"]}
        headers={role:auth(users[role][1]) for role in ("admin","student","parent","teacher","outsider")}
        campus=auth(f"bus-campus-1-{tag}@example.test")
        other_campus=auth(f"bus-campus-2-{tag}@example.test")
        response=client.post("/api/v1/transport/vehicles",headers=headers["admin"],json={"registration":tag,"driver":"Operator","capacity":30,"route":"School bus route"})
        assert response.status_code==201,response.text
        root=f"/api/v1/transport/vehicles/{response.json()['id']}"
        assert client.get(root+"/tracking-policy").status_code==401
        for role in ("student","parent","teacher"):
            assert client.get(root+"/tracking-policy",headers=headers[role]).status_code==403
        for denied in (headers["outsider"],other_campus):
            assert client.get(root+"/tracking-policy",headers=denied).status_code==404
            assert client.post(root+"/position",headers=denied,json={"latitude":17,"longitude":78,"accuracy":5}).status_code==404
        for allowed in (headers["admin"],campus):
            response=client.get(root+"/tracking-policy",headers=allowed)
            assert response.status_code==200,response.text
            assert response.headers["cache-control"]=="no-store"
            assert response.json()["max_session_seconds"]==14400
            assert response.json()["contexts"]==["TRANSPORT"]
            assert client.post(root+"/position",headers=allowed,json={"latitude":17,"longitude":78,"accuracy":5}).status_code==201
