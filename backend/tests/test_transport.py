from fastapi.testclient import TestClient
from app.main import app
from test_academic_workflows import scenario,PASSWORD

def test_transport_scope_and_capacity(scenario):
    _,_,users,tag=scenario
    with TestClient(app) as c:
        def auth(key):
            r=c.post("/api/v1/auth/login",json={"email":users[key][1],"password":PASSWORD})
            assert r.status_code==200,r.text
            return {"Authorization":"Bearer "+r.json()["access_token"]}
        admin,student,parent,other,outsider=map(auth,["admin","student","parent","other","outsider"])
        root="/api/v1/transport"
        p={"registration":tag,"driver":"Test driver","capacity":1,"route":"Campus"}
        r=c.post(root+"/vehicles",headers=admin,json=p)
        assert r.status_code==201,r.text
        vid=r.json()["id"]
        assert c.post(root+"/vehicles",headers=student,json=p).status_code==403
        assert c.put(root+"/allocation",headers=admin,json={"student_id":users["student"][0],"vehicle_id":vid}).status_code==200
        assert c.put(root+"/allocation",headers=admin,json={"student_id":users["other"][0],"vehicle_id":vid}).status_code==409
        assert c.post(root+"/fences",headers=admin,json={"name":"Campus","latitude":17,"longitude":78,"radius":100}).status_code==201
        path=root+f"/vehicles/{vid}"
        for lat in (17,18):
            assert c.post(path+"/position",headers=admin,json={"latitude":lat,"longitude":78,"accuracy":5}).status_code==201
        assert len(c.get(path+"/crossings",headers=admin).json())==2
        for h in (student,parent):
            assert len(c.get(path+"/history",headers=h).json())==2
            assert c.post(path+"/position",headers=h,json={"latitude":17,"longitude":78}).status_code==403
        for h in (other,outsider):
            assert c.get(path+"/history",headers=h).status_code==404
