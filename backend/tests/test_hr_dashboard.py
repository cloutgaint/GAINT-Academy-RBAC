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


def test_hr_dashboard_populated_isolation():
    from types import SimpleNamespace
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session
    from app.database import Base
    from app.models import User
    from app.hr_models import HRMaster, Employee, StaffAttendance, Payroll, Candidate
    from app.hr import dashboard_data
    from unittest.mock import patch
    engine=create_engine("sqlite://")
    Base.metadata.create_all(engine)
    today=date.today().isoformat()
    with Session(engine) as db:
        for tenant in (101,102):
            u=User(email=f"hr-{tenant}@example.test",name="HR",role="HR",password_hash="unused",tenant_id=tenant,campus_id=1,is_active=True)
            db.add(u);db.flush()
            m=HRMaster(tenant_id=tenant,kind="Department",code="D",name=f"Department {tenant}")
            db.add(m);db.flush()
            e=Employee(tenant_id=tenant,user_id=u.id,code="E",department_id=m.id,designation_id=m.id,shift_id=m.id,joined=today,active=True)
            db.add(e);db.flush()
            db.add(StaffAttendance(tenant_id=tenant,employee_id=e.id,day=today,status="Present"))
            db.add(Payroll(tenant_id=tenant,employee_id=e.id,month=today[:7],basic_paise=10000,allowance_paise=0,deduction_paise=0,net_paise=10000,status="Draft",created_by=u.id))
            db.add(Candidate(tenant_id=tenant,name="Candidate",email="candidate@example.test",position="Teacher"))
        db.commit()
        user=SimpleNamespace(tenant_id=101)
        with patch("app.hr.allowed",return_value=True):
            data=dashboard_data(db,user,["Staff","Attendance","Payroll","Recruitment"])
        cards={x["label"]:x["value"] for x in data["cards"]}
        assert cards["Active employees"]==1
        assert cards["Present today"]==1
        assert cards["Payroll awaiting approval"]==1
        assert cards["Active candidates"]==1
        assert data["sections"]["departments"]==[{"name":"Department 101","count":1}]
        with patch("app.hr.allowed",side_effect=lambda db,u,page,action:page!="Payroll"):
            restricted=dashboard_data(db,user,["Staff","Payroll"])
        assert "payroll" not in restricted["sections"]
        assert all(x["page"]!="Payroll" for x in restricted["cards"])
    engine.dispose()
