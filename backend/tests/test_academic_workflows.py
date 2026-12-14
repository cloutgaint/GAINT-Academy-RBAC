from datetime import date, timedelta
from uuid import uuid4
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.models import User, ParentStudentLink
from app.security import hash_password

ROOT="/api/v1/academic"
PASSWORD="AcademicTest@12345"

@pytest.fixture
def scenario():
    tag=uuid4().hex[:12]
    tenant=int(tag[:7],16)*2+100  # Positive int32; adjacent outsider ID is reserved.
    users={}
    with SessionLocal() as db:
        for key,role,t in [
            ("admin","Institution Admin",tenant),("teacher","Teacher",tenant),
            ("student","Student",tenant),("parent","Parent / Guardian",tenant),
            ("other","Student",tenant),("outsider","Institution Admin",tenant+1),
            ("accounts","Accounts",tenant)]:
            u=User(email=f"{key}-{tag}@example.test",name=key,role=role,tenant_id=t,campus_id=1,password_hash=hash_password(PASSWORD),is_active=True)
            db.add(u);db.flush();users[key]=(u.id,u.email)
        db.add(ParentStudentLink(parent_user_id=users["parent"][0],student_user_id=users["student"][0],tenant_id=tenant))
        db.commit()
    with TestClient(app) as client:
        headers={}
        for key,(_,email) in users.items():
            r=client.post("/api/v1/auth/login",json={"email":email,"password":PASSWORD})
            assert r.status_code==200,r.text
            headers[key]={"Authorization":"Bearer "+r.json()["access_token"]}
        def call(method,path,role="admin",body=None,status=200):
            r=client.request(method,ROOT+path,headers=headers[role],json=body)
            assert r.status_code==status,r.text
            return r.json()
        gid=call("POST","/groups",body={"code":tag,"name":"Class A","academic_year":"2026-27","campus_id":1},status=201)["id"]
        for key in ("teacher","student","other"):
            call("POST",f"/groups/{gid}/allocations",body={"user_id":users[key][0]},status=201)
        yield call,gid,users,tag

def test_subject_course_semester(scenario):
    call,gid,users,tag=scenario
    subject={"code":tag,"name":"Mathematics"}
    sid=call("POST","/subjects",body=subject,status=201)["id"]
    call("POST","/subjects",body=subject,status=409)
    call("POST","/subjects","student",subject,403)
    cid=call("POST","/courses",body={"code":tag,"name":"Science","semesters":2},status=201)["id"]
    allocation={"course_id":cid,"subject_id":sid,"semester":1}
    call("POST","/semester-subjects",body=allocation,status=201)
    call("POST","/semester-subjects",body=allocation,status=409)
    call("POST","/semester-subjects",body={**allocation,"semester":3},status=422)
    call("POST","/semester-subjects","outsider",allocation,404)
    assert any(x["subject_id"]==sid for x in call("GET","/semester-subjects"))
    assert not any(x["id"]==sid for x in call("GET","/subjects","outsider"))

def test_timetable_conflicts_and_access(scenario):
    call,gid,users,tag=scenario
    sid=call("POST","/subjects",body={"code":tag,"name":"Math"},status=201)["id"]
    path=f"/groups/{gid}/slots"
    slot={"subject_id":sid,"teacher_id":users["teacher"][0],"day":1,"start_time":"09:00","end_time":"10:00"}
    call("POST",path,body=slot,status=201)
    call("POST",path,body={**slot,"start_time":"09:30","end_time":"10:30"},status=409)
    call("POST",path,body={**slot,"start_time":"11:00","end_time":"10:00"},status=422)
    call("POST",path,"teacher",slot,403)
    call("POST",path,body={**slot,"start_time":"10:00","end_time":"11:00"},status=201)
    assert len(call("GET",path,"student"))==2
    call("GET",path,"outsider",status=404)
    call("GET",path,"accounts",status=403)

def test_admission_enrollment(scenario):
    call,gid,users,tag=scenario
    email=f"new-{tag}@example.test"
    aid=call("POST","/admissions",body={"name":"New student","email":email,"group_id":gid},status=201)["id"]
    path=f"/admissions/{aid}"
    call("POST",path+"/enroll",body={"password":PASSWORD},status=409)
    call("PUT",path,"outsider",{"status":"Approved"},404)
    call("PUT",path,body={"status":"Approved"})
    sid=call("POST",path+"/enroll",body={"password":PASSWORD},status=201)["student_id"]
    call("POST",path+"/enroll",body={"password":PASSWORD},status=409)
    assert any(x["id"]==sid for x in call("GET",f"/groups/{gid}/students"))
    assert any(x["id"]==aid and x["status"]=="Enrolled" for x in call("GET","/admissions"))
    with TestClient(app) as c:
        assert c.post("/api/v1/auth/login",json={"email":email,"password":PASSWORD}).status_code==200

def test_parent_leave(scenario):
    call,gid,users,tag=scenario
    day=(date.today()+timedelta(days=2)).isoformat()
    body={"student_id":users["student"][0],"start_day":day,"end_day":day,"reason":"Family event"}
    call("POST","/student-leave","parent",{**body,"student_id":users["other"][0]},404)
    call("POST","/student-leave","parent",{**body,"end_day":"2000-01-01"},422)
    lid=call("POST","/student-leave","parent",body,201)["id"]
    path=f"/student-leave/{lid}"
    call("PUT",path,"parent",{"status":"Approved"},403)
    call("PUT",path,"outsider",{"status":"Approved"},404)
    call("PUT",path,body={"status":"Approved"})
    assert any(x["id"]==lid and x["status"]=="Approved" for x in call("GET","/student-leave","parent"))
    call("PUT",path,body={"status":"Rejected"},status=404)

def test_report_card_publication_and_scope(scenario):
    call,gid,users,tag=scenario
    path=f"/groups/{gid}"
    iid=call("POST",path+"/items","teacher",{"kind":"Exams","title":"Exam","subject":"Math","day":date.today().isoformat()},201)["id"]
    item=path+f"/items/{iid}"
    for key,marks in [("student",85),("other",95)]:
        call("PUT",item+"/grade","teacher",{"student_id":users[key][0],"marks":marks})
    assert call("GET",path+"/report-cards","student")==[]
    call("POST",item+"/publish","teacher",status=403)
    call("POST",item+"/publish")
    for role in ("student","parent"):
        cards=call("GET",path+"/report-cards",role)
        assert len(cards)==1
        assert cards[0]["student_id"]==users["student"][0]
        assert cards[0]["percentage"]==85
        assert cards[0]["grade"]=="A"
    assert len(call("GET",path+"/report-cards","teacher"))==2
    from io import BytesIO
    from pypdf import PdfReader
    with TestClient(app) as c:
        token=c.post("/api/v1/auth/login",json={"email":users["student"][1],"password":PASSWORD}).json()["access_token"]
        headers={"Authorization":"Bearer "+token}
        pdf=c.get(ROOT+path+f"/report-cards/{users['student'][0]}/pdf",headers=headers)
        assert pdf.status_code==200 and pdf.headers["content-type"]=="application/pdf"
        text=" ".join(p.extract_text() for p in PdfReader(BytesIO(pdf.content)).pages)
        assert "85.0%" in text and "Math" in text
        assert c.get(ROOT+path+f"/report-cards/{users['other'][0]}/pdf",headers=headers).status_code==404
    call("GET",path+"/report-cards","outsider",status=404)
    call("PUT",item+"/grade","teacher",{"student_id":users["student"][0],"marks":99},409)

def test_postgres_concurrent_timetable(scenario):
    from app.database import engine
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier
    if engine.dialect.name!="postgresql":pytest.skip("Requires dedicated PostgreSQL test database")
    call,gid,users,tag=scenario
    sid=call("POST","/subjects",body={"code":tag,"name":"Concurrency"},status=201)["id"]
    slot={"subject_id":sid,"teacher_id":users["teacher"][0],"day":1,"start_time":"09:00","end_time":"10:00"}
    barrier=Barrier(2,timeout=15)
    with TestClient(app) as c:
        token=c.post("/api/v1/auth/login",json={"email":users["admin"][1],"password":PASSWORD}).json()["access_token"]
        def worker():
            barrier.wait()
            return c.post(ROOT+f"/groups/{gid}/slots",json=slot,headers={"Authorization":"Bearer "+token}).status_code
        with ThreadPoolExecutor(max_workers=2) as pool:
            assert sorted(pool.map(lambda _:worker(),range(2)))==[201,409]
    assert len(call("GET",f"/groups/{gid}/slots"))==1

def test_master_edit_delete_curriculum_and_teacher_subject(scenario):
    call,gid,users,tag=scenario
    sid=call("POST","/subjects",body={"code":"S"+tag,"name":"Physics"},status=201)["id"]
    call("PUT",f"/subjects/{sid}",body={"code":"S"+tag,"name":"Applied Physics"})
    assert next(x for x in call("GET","/subjects") if x["id"]==sid)["name"]=="Applied Physics"
    cid=call("POST","/courses",body={"code":"C"+tag,"name":"Science","semesters":4},status=201)["id"]
    enrollment=call("POST","/course-enrollments",body={"student_id":users["student"][0],"course_id":cid,"semester":1},status=201)["id"]
    call("PUT",f"/course-enrollments/{enrollment}",body={"student_id":users["student"][0],"course_id":cid,"semester":2})
    assert call("GET","/course-enrollments","student")[0]["semester"]==2
    allocation=call("POST","/teacher-subjects",body={"group_id":gid,"subject_id":sid,"teacher_id":users["teacher"][0]},status=201)["id"]
    assert call("GET","/teacher-subjects","teacher")[0]["teacher_id"]==users["teacher"][0]
    call("DELETE",f"/teacher-subjects/{allocation}")
    disposable=call("POST","/subjects",body={"code":"D"+tag,"name":"Disposable"},status=201)["id"]
    call("DELETE",f"/subjects/{disposable}")

def test_timetable_edit_delete_term_grading_and_leave_attendance(scenario):
    call,gid,users,tag=scenario
    sid=call("POST","/subjects",body={"code":"T"+tag,"name":"Mathematics"},status=201)["id"]
    path=f"/groups/{gid}/slots"
    slot=call("POST",path,body={"subject_id":sid,"teacher_id":users["teacher"][0],"day":2,"start_time":"09:00","end_time":"10:00"},status=201)["id"]
    call("PUT",f"{path}/{slot}",body={"subject_id":sid,"teacher_id":users["teacher"][0],"day":2,"start_time":"10:00","end_time":"11:00"})
    assert call("GET",path)[0]["start_time"]=="10:00"
    call("DELETE",f"{path}/{slot}")
    assert call("GET",path)==[]

    today=date.today().isoformat()
    term=call("POST","/terms",body={"name":"Term "+tag,"start_day":today,"end_day":today},status=201)["id"]
    call("POST","/grading-bands",body={"label":"Excellent","minimum_percent":80},status=201)
    call("POST","/grading-bands",body={"label":"Needs Work","minimum_percent":0},status=201)
    iid=call("POST",f"/groups/{gid}/items","teacher",{"kind":"Exams","title":"Term Exam","subject":"Math","day":today},201)["id"]
    call("PUT",f"/groups/{gid}/items/{iid}/grade","teacher",{"student_id":users["student"][0],"marks":85})
    call("POST",f"/groups/{gid}/items/{iid}/publish")
    cards=call("GET",f"/groups/{gid}/report-cards?term_id={term}","student")
    assert cards[0]["term"]=="Term "+tag and cards[0]["grade"]=="Excellent"

    leave=call("POST","/student-leave","parent",{"student_id":users["student"][0],"start_day":today,"end_day":today,"reason":"Medical"},201)["id"]
    call("PUT",f"/student-leave/{leave}",body={"status":"Approved"})
    saved=call("POST",f"/groups/{gid}/attendance","teacher",{"student_id":users["student"][0],"day":today,"status":"Absent"})
    assert saved["status"]=="Excused" and saved["approved_leave"] is True


def test_student_hall_ticket_pdf_and_scope(scenario):
    from io import BytesIO
    from pypdf import PdfReader
    call,gid,users,tag=scenario
    path=f"/groups/{gid}/hall-ticket/pdf"
    call("GET",path,"student",status=404)
    call("POST",f"/groups/{gid}/items","teacher",{"kind":"Exams","title":"Upcoming exam","subject":"Mathematics","day":(date.today()+timedelta(days=1)).isoformat(),"details":"Room 12, 09:00"},201)
    call("POST",f"/groups/{gid}/items","teacher",{"kind":"Exams","title":"Past exam","subject":"History","day":(date.today()-timedelta(days=1)).isoformat()},201)
    with TestClient(app) as c:
        for role in ("student","other","parent","teacher","outsider"):
            token=c.post("/api/v1/auth/login",json={"email":users[role][1],"password":PASSWORD}).json()["access_token"]
            pdf=c.get(ROOT+path,headers={"Authorization":"Bearer "+token})
            if role not in ("student","other"):
                assert pdf.status_code==403
                continue
            assert pdf.status_code==200
            assert pdf.headers["content-type"]=="application/pdf"
            assert pdf.headers["cache-control"]=="no-store"
            content=" ".join(p.extract_text() for p in PdfReader(BytesIO(pdf.content)).pages)
            assert f"ID: {users[role][0]}" in content
            assert "Upcoming exam" in content and "Room 12" in content
            assert "Past exam" not in content
        assert c.get(ROOT+path).status_code==401
