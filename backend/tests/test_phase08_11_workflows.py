from datetime import date, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.database import SessionLocal
from app.main import app
from app.models import AcademicAllocation, AcademicGroup, ParentStudentLink, User
from app.security import hash_password

PASSWORD = "RoleWorkflow@12345"


@pytest.fixture
def role_scenario():
    tag = uuid4().hex[:10]
    tenant = int(tag[:7], 16) + 2000
    users = {}
    with SessionLocal() as db:
        for key, role in (("admin", "Institution Admin"), ("teacher", "Teacher"), ("student", "Student"), ("parent", "Parent / Guardian")):
            row = User(email=f"{key}-{tag}@example.test", name=key.title(), role=role, password_hash=hash_password(PASSWORD), tenant_id=tenant, campus_id=1, is_active=True)
            db.add(row); db.flush(); users[key] = (row.id, row.email)
        group = AcademicGroup(tenant_id=tenant, campus_id=1, code=tag, name="Role Class", academic_year="2026-27")
        db.add(group); db.flush()
        db.add_all([AcademicAllocation(group_id=group.id, user_id=users[k][0], tenant_id=tenant) for k in ("teacher", "student")])
        db.add(ParentStudentLink(parent_user_id=users["parent"][0], student_user_id=users["student"][0], tenant_id=tenant))
        db.commit(); gid = group.id
    with TestClient(app) as client:
        headers = {}
        for key, (_, email) in users.items():
            response = client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD})
            assert response.status_code == 200
            headers[key] = {"Authorization": "Bearer " + response.json()["access_token"]}
        yield client, headers, users, gid


def test_admin_operational_workflows(role_scenario):
    client, h, users, gid = role_scenario
    samples = {
        "HOSTEL": {"title": "Room A-12", "subject_user_id": users["student"][0], "data": {"building": "A", "room": "12", "bed": "1"}},
        "ASSET": {"title": "Projector", "data": {"asset_code": "AST-1", "category": "Equipment", "condition": "Good", "quantity": 1}},
        "VISITOR": {"title": "Guest visit", "data": {"phone": "9999999999", "purpose": "Meeting", "visitor_name": "Test visitor", "host": "Office", "check_in": "2026-01-01T10:00:00"}},
        "HEALTH": {"title": "Annual screening", "subject_user_id": users["student"][0], "data": {"summary": "Fit", "visit_date": "2026-01-01", "symptoms": "None", "care": "Screening"}},
        "TRANSPORT": {"title": "Route A", "data": {"vehicle": "BUS-1", "latitude": 16.5, "longitude": 80.6}},
        "EVENT": {"title": "Science day", "starts_at": "2027-01-10T10:00", "ends_at": "2027-01-10T16:00"},
        "REPORT": {"title": "Monthly governance report", "data": {"period": "2026-12"}},
    }
    for kind, body in samples.items():
        response = client.post(f"/api/v1/workflows/{kind}", headers=h["admin"], json=body)
        assert response.status_code == 201, response.text
        assert client.get(f"/api/v1/workflows/{kind}", headers=h["admin"]).json()[0]["title"] == body["title"]
    summary = client.get("/api/v1/institution-reports/summary", headers=h["admin"])
    assert summary.status_code == 200
    assert summary.json()["workflows_by_kind"]["ASSET"] == 1


def test_lms_online_exam_grievance_and_profile(role_scenario):
    client, h, users, gid = role_scenario
    material = client.post("/api/v1/workflows/MATERIAL", headers=h["teacher"], json={"title": "Algebra video", "group_id": gid, "status": "Published", "data": {"url": "https://example.test/video"}})
    assert material.status_code == 201, material.text
    attachment=client.post(f"/api/v1/workflows/MATERIAL/{material.json()['id']}/attachment",headers=h["teacher"],files={"upload":("lesson.txt",b"Algebra lesson","text/plain")})
    assert attachment.status_code==201,attachment.text
    visible_material=client.get("/api/v1/workflows/MATERIAL", headers=h["student"]).json()[0]
    assert visible_material["title"] == "Algebra video"
    aid=visible_material["data"]["attachments"][0]["id"]
    download=client.get(f"/api/v1/workflows/MATERIAL/{material.json()['id']}/attachment/{aid}",headers=h["student"])
    assert download.status_code==200 and download.content==b"Algebra lesson"

    exam = client.post("/api/v1/workflows/ONLINE_EXAM", headers=h["teacher"], json={"title": "Math quiz", "group_id": gid, "status": "Published", "data": {"questions": [{"prompt": "2+2", "choices": ["3", "4"], "correct_answer": "4"}]}})
    assert exam.status_code == 201, exam.text
    exam_id = exam.json()["id"]
    visible = client.get("/api/v1/workflows/ONLINE_EXAM", headers=h["student"]).json()[0]
    assert "correct_answer" not in visible["data"]["questions"][0]
    attempt = client.post("/api/v1/workflows/EXAM_ATTEMPT", headers=h["student"], json={"title": "submission", "data": {"exam_id": exam_id, "answers": ["4"]}})
    assert attempt.status_code == 201 and attempt.json()["data"]["score"] == 1
    assert client.post("/api/v1/workflows/EXAM_ATTEMPT", headers=h["student"], json={"title": "again", "data": {"exam_id": exam_id, "answers": ["4"]}}).status_code == 409

    grievance = client.post("/api/v1/workflows/GRIEVANCE", headers=h["student"], json={"title": "Classroom issue", "details": "Projector unavailable"})
    assert grievance.status_code == 201 and grievance.json()["status"] == "Pending"
    resolved = client.put(f"/api/v1/workflows/GRIEVANCE/{grievance.json()['id']}", headers=h["admin"], json={"status": "Resolved", "details": "Replacement installed"})
    assert resolved.status_code == 200 and resolved.json()["status"] == "Resolved"

    profile = {"phone": "9876543210", "date_of_birth": "2012-05-10", "address": "Campus Road", "emergency_contact": "Parent 9876543210", "blood_group": "O+"}
    assert client.put("/api/v1/profile/me", headers=h["student"], json=profile).status_code == 200
    assert client.get("/api/v1/profile/me", headers=h["student"]).json()["blood_group"] == "O+"


def test_private_messaging_ptm_notifications_and_scope(role_scenario):
    client, h, users, gid = role_scenario
    message = client.post("/api/v1/workflows/MESSAGE", headers=h["parent"], json={"title": "Progress question", "details": "Can we discuss progress?", "assigned_to": users["teacher"][0]})
    assert message.status_code == 201, message.text
    assert client.get("/api/v1/workflows/MESSAGE", headers=h["teacher"]).json()[0]["title"] == "Progress question"
    ptm = client.post("/api/v1/workflows/PTM", headers=h["parent"], json={"title": "PTM request", "assigned_to": users["teacher"][0], "starts_at": "2027-01-12T15:00"})
    assert ptm.status_code == 201
    assert client.put(f"/api/v1/workflows/PTM/{ptm.json()['id']}", headers=h["teacher"], json={"status": "Approved"}).status_code == 200

    proposed=client.post("/api/v1/workflows/EVENT",headers=h["teacher"],json={"title":"Teacher science fair","starts_at":"2027-02-01T10:00"})
    assert proposed.status_code==201 and proposed.json()["status"]=="Proposed"
    assert client.put(f"/api/v1/workflows/EVENT/{proposed.json()['id']}",headers=h["admin"],json={"status":"Approved"}).status_code==200
    assert any(x["id"]==proposed.json()["id"] for x in client.get("/api/v1/workflows/EVENT",headers=h["student"]).json())

    notice = client.post("/api/v1/workflows/NOTIFICATION", headers=h["admin"], json={"title": "Fee reminder", "assigned_to": users["parent"][0], "status": "Published"})
    assert notice.status_code == 201
    assert client.get("/api/v1/workflows/NOTIFICATION", headers=h["parent"]).json()[0]["title"] == "Fee reminder"
    token = "ExponentPushToken[role-workflow-test-123456]"
    registered = client.post("/api/v1/push-subscriptions", headers=h["parent"], json={"platform": "android", "device_token": token})
    assert registered.status_code == 201
    assert client.delete(f"/api/v1/push-subscriptions/{registered.json()['id']}", headers=h["parent"]).json()["active"] is False


def test_concurrent_exam_submission(role_scenario):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier
    client, h, users, gid = role_scenario
    exam = client.post("/api/v1/workflows/ONLINE_EXAM", headers=h["teacher"], json={
        "title": "Concurrent quiz", "group_id": gid, "status": "Published",
        "data": {"questions": [{"prompt": "2+2", "choices": ["3", "4"], "correct_answer": "4"}]}
    })
    assert exam.status_code == 201, exam.text
    exam_id = exam.json()["id"]
    barrier = Barrier(2)
    def submit():
        barrier.wait(timeout=10)
        return client.post("/api/v1/workflows/EXAM_ATTEMPT", headers=h["student"], json={
            "title": "Concurrent submission", "data": {"exam_id": exam_id, "answers": ["4"]}
        })
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda _: submit(), range(2)))
    assert sorted(r.status_code for r in responses) == [201, 409], [r.text for r in responses]
    attempts = client.get("/api/v1/workflows/EXAM_ATTEMPT", headers=h["student"])
    assert attempts.status_code == 200
    assert len([row for row in attempts.json() if row["data"]["exam_id"] == exam_id]) == 1


def test_exam_schedule_results_and_access(role_scenario):
    from datetime import datetime, timezone
    client, h, users, gid = role_scenario
    now = datetime.now(timezone.utc)
    def create(start, end):
        return client.post("/api/v1/workflows/ONLINE_EXAM", headers=h["teacher"], json={
            "title": "Scheduled quiz", "group_id": gid, "status": "Published",
            "starts_at": start.isoformat(timespec="seconds"), "ends_at": end.isoformat(timespec="seconds"),
            "data": {"questions": [{"prompt": "2+2", "choices": ["3", "4"], "correct_answer": "4"}]}
        })
    def submit(exam_id, answers):
        return client.post("/api/v1/workflows/EXAM_ATTEMPT", headers=h["student"], json={
            "title": "Submission", "data": {"exam_id": exam_id, "answers": answers}
        })
    assert create(now + timedelta(hours=2), now + timedelta(hours=1)).status_code == 422
    for start, end in [(now + timedelta(hours=1), now + timedelta(hours=2)),
                       (now - timedelta(hours=2), now - timedelta(hours=1))]:
        exam = create(start, end)
        assert exam.status_code == 201, exam.text
        assert submit(exam.json()["id"], ["4"]).status_code == 409
    exam = create(now - timedelta(hours=1), now + timedelta(hours=1))
    assert exam.status_code == 201, exam.text
    exam_id = exam.json()["id"]
    for answers in ([], ["invalid"], ["4", "4"]):
        assert submit(exam_id, answers).status_code == 422
    assert submit(exam_id, ["4"]).status_code == 201
    assert submit(exam_id, ["4"]).status_code == 409
    path = f"/api/v1/online-exams/{exam_id}/results"
    for role in ("teacher", "admin"):
        report = client.get(path, headers=h[role])
        assert report.status_code == 200, report.text
        assert report.json()["attempt_count"] == 1
        assert report.json()["average_percentage"] == 100
        assert report.json()["rows"][0]["student_id"] == users["student"][0]
    for role in ("student", "parent"):
        assert client.get(path, headers=h[role]).status_code == 403
    history = client.get("/api/v1/workflows/EXAM_ATTEMPT", headers=h["student"])
    assert history.status_code == 200
    assert any(row["data"]["exam_id"] == exam_id and row["data"]["score"] == 1 for row in history.json())


def test_published_exam_integrity(role_scenario):
    client, h, users, gid = role_scenario
    body = {"title": "Integrity quiz", "group_id": gid, "status": "Draft",
            "data": {"questions": [{"prompt": "Question", "choices": ["A", "B"], "correct_answer": "A"}]}}
    response = client.post("/api/v1/workflows/ONLINE_EXAM", headers=h["teacher"], json=body)
    assert response.status_code == 201, response.text
    eid = response.json()["id"]
    path = f"/api/v1/workflows/ONLINE_EXAM/{eid}"
    assert client.put(path, headers=h["teacher"], json={"title": "Edited draft"}).status_code == 200
    assert client.put(path, headers=h["teacher"], json={"status": "Published"}).status_code == 200
    assert client.put(path, headers=h["admin"], json={"status": "Draft"}).status_code == 409
    assert client.put(path, headers=h["admin"], json={"ends_at": "2099-01-01T10:00"}).status_code == 409
    assert client.put(path, headers=h["admin"], json={"data": body["data"]}).status_code == 409
    report = client.get(f"/api/v1/online-exams/{eid}/results", headers=h["admin"], params={"offset": 50, "limit": 50})
    assert report.status_code == 200, report.text
    assert report.json()["rows"] == []
    assert report.json()["offset"] == 50


def test_exam_report_tenant_scope(role_scenario):
    from app.models import RoleWorkflow
    client, h, users, gid = role_scenario
    with SessionLocal() as db:
        teacher = db.get(User, users["teacher"][0])
        foreign_exam = RoleWorkflow(
            tenant_id=teacher.tenant_id + 100000000, campus_id=1,
            kind="ONLINE_EXAM", created_by=teacher.id, title="Isolation fixture",
            status="Published", data_json="{}")
        db.add(foreign_exam)
        db.commit()
        eid = foreign_exam.id
    for role in ("teacher", "admin"):
        response = client.get(f"/api/v1/online-exams/{eid}/results", headers=h[role])
        assert response.status_code == 404
    assert client.put(f"/api/v1/workflows/ONLINE_EXAM/{eid}", headers=h["admin"],
                      json={"title": "Changed"}).status_code == 404
