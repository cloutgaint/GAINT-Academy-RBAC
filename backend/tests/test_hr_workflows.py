from datetime import date
from fastapi.testclient import TestClient
from app.main import app
from test_academic_workflows import scenario, PASSWORD

def test_hr_lifecycle(scenario):
    _,_,users,tag=scenario
    with TestClient(app) as c:
        headers={}
        for role,(_,email) in users.items():
            r=c.post("/api/v1/auth/login",json={"email":email,"password":PASSWORD})
            assert r.status_code==200,r.text
            headers[role]={"Authorization":"Bearer "+r.json()["access_token"]}
        def call(method,path,body=None,role="admin",status=200):
            r=c.request(method,"/api/v1/hr/"+path,json=body,headers=headers[role])
            assert r.status_code==status,r.text
            return r.json()
        ids={}
        for kind in ("Department","Designation","Shift"):
            p={"kind":kind,"code":tag,"name":kind}
            if kind=="Shift":p.update(start_time="09:00",end_time="17:00")
            ids[kind]=call("POST","masters",p,status=201)["id"]
        p={"user_id":users["teacher"][0],"code":tag,"department_id":ids["Department"],"designation_id":ids["Designation"],"shift_id":ids["Shift"],"joined":date.today().isoformat()}
        eid=call("POST","employees",p,status=201)["id"]
        call("POST","employees",p,status=409)
        call("GET","employees",role="student",status=403)
        assert call("GET","employees",role="outsider")==[]
        call("POST","attendance",{"employee_id":eid,"day":date.today().isoformat(),"status":"Present"},status=201)
        call("POST","leave-allowances",{"employee_id":eid,"year":date.today().year,"days":12},status=201)
        assert call("GET","leave-allowances")[0]["remaining_days"]==12
        month=date.today().strftime("%Y-%m")
        call("POST","salaries",{"employee_id":eid,"effective_month":month,"basic_paise":3000000,"allowance_paise":500000,"deduction_paise":200000},status=201)
        pid=call("POST","payroll",{"employee_id":eid,"month":month},status=201)["id"]
        assert call("GET","payroll")[0]["net_paise"]==3300000
        call("PUT",f"payroll/{pid}",{"status":"Approved"},status=403)
        call("POST","evaluations",{"employee_id":eid,"period":month,"score":90,"feedback":"Good"},status=201)
        cid=call("POST","candidates",{"name":"Candidate","email":"candidate@example.test","position":"Teacher"},status=201)["id"]
        call("PUT",f"candidates/{cid}",{"status":"Hired"},status=409)
        call("PUT",f"candidates/{cid}",{"status":"Interview"})
        assert call("GET","reports")["present_today"]==1
