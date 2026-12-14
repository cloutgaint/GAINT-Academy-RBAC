import datetime as dt
import json
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.account_erasure import AccountErasureCase, process_due
from app.database import SessionLocal
from app.identity_documents import Document
from app.main import app
from app.models import (Audit, PushSubscription, RefreshToken, SosEvent, StaffLeave,
                        StudentLocation, StudentProfile, User, utcnow)
from app.seed import DEMO_PASSWORD

client = TestClient(app)
PASSWORD = "ErasureTestPass@123"


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def login(email, password=DEMO_PASSWORD):
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return response.json()


def admin_headers():
    return auth(login("admin@gaintacademy.com")["access_token"])


def requested_account(admin, *, with_records=True):
    """Create a teacher with personal and regulated records, then submit a deletion request."""
    email = f"erasure-{uuid4().hex[:10]}@gaintacademy.com"
    created = client.post("/api/v1/admin/accounts", headers=admin, json={
        "email": email, "name": "Erasure Candidate", "role": "Teacher", "campus_id": 1, "password": PASSWORD})
    assert created.status_code == 201, created.text
    uid = created.json()["id"]
    if with_records:
        with SessionLocal() as db:
            tenant = db.get(User, uid).tenant_id
            db.add_all([
                StudentProfile(user_id=uid, tenant_id=tenant, phone="9999999999", date_of_birth="1990-01-01",
                               address="12 Private Lane", emergency_contact="Relative 8888888888", blood_group="O+"),
                StudentLocation(student_user_id=uid, tenant_id=tenant, latitude=17.4, longitude=78.5),
                PushSubscription(tenant_id=tenant, user_id=uid, platform="android", device_token="token-" + uuid4().hex),
                StaffLeave(tenant_id=tenant, user_id=uid, start_day="2026-01-01", end_day="2026-01-02", reason="Medical treatment details"),
                SosEvent(student_user_id=uid, tenant_id=tenant, latitude=17.4, longitude=78.5, message="Help near home"),
                Document(tenant_id=tenant, campus_id=1, owner_id=uid, mime="application/pdf", digest="0" * 64, content=b"%PDF-private"),
            ])
            db.commit()
    session = login(email, PASSWORD)
    request = client.post("/api/v1/auth/account/deletion-request", headers=auth(session["access_token"]),
                          json={"password": PASSWORD, "confirmation": "DELETE MY ACCOUNT"})
    assert request.status_code == 202, request.text
    rows = client.get("/api/v1/auth/account/deletion-requests", headers=admin).json()
    request_id = next(row["request_id"] for row in rows if row["resource"] == f"user:{uid}")
    return uid, email, request_id


def review(admin, request_id, decision):
    response = client.post(f"/api/v1/auth/account/deletion-requests/{request_id}/retention-review", headers=admin,
                           json={"decision": decision, "policy_reference": "POL-RET-01",
                                 "rationale": "Statutory retention obligations reviewed by privacy office."})
    assert response.status_code == 200, response.text


def erase(admin, request_id, days=30, confirmation="ERASE ACCOUNT DATA"):
    return client.post(f"/api/v1/auth/account/deletion-requests/{request_id}/erasure", headers=admin,
                       json={"confirmation": confirmation, "policy_reference": "POL-RET-01", "retention_days": days})


def test_erasure_requires_admin_confirmation_and_completed_review():
    admin = admin_headers()
    uid, _, request_id = requested_account(admin, with_records=False)
    assert erase(admin, request_id).status_code == 409
    review(admin, request_id, "retain_pending")
    assert erase(admin, request_id).status_code == 409
    review(admin, request_id, "review_complete")
    assert erase(admin, request_id, confirmation="ERASE").status_code == 422
    assert erase(admin, request_id, days=-1).status_code == 422
    assert erase(admin, request_id, days=3651).status_code == 422
    teacher = auth(login("teacher@gaintacademy.com")["access_token"])
    assert erase(teacher, request_id).status_code == 403
    assert client.get(f"/api/v1/auth/account/deletion-requests/{request_id}/erasure", headers=teacher).status_code == 403
    assert erase(admin, 999999999).status_code == 404
    with SessionLocal() as db:
        assert db.get(User, uid).name == "Erasure Candidate"


def test_erasure_anonymizes_account_and_retains_regulated_records_until_lifecycle():
    admin = admin_headers()
    uid, email, request_id = requested_account(admin)
    review(admin, request_id, "review_complete")
    response = erase(admin, request_id, days=30)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["status"] == "anonymized"
    assert body["summary"]["account"]["profile"] == 1
    assert body["summary"]["account"]["locations"] == 1
    assert body["summary"]["account"]["devices"] == 1

    with SessionLocal() as db:
        user = db.get(User, uid)
        assert user.name == "Erased user" and user.email.endswith("@erased.invalid")
        assert email not in user.email and not user.is_active
        for model, column in ((StudentProfile, StudentProfile.user_id), (StudentLocation, StudentLocation.student_user_id),
                              (PushSubscription, PushSubscription.user_id), (RefreshToken, RefreshToken.user_id)):
            assert db.scalar(select(model).where(column == uid)) is None, model.__name__
        # Regulated records remain, linked only to the pseudonymous id, until retention ends.
        assert db.scalar(select(StaffLeave.reason).where(StaffLeave.user_id == uid)) == "Medical treatment details"
        assert db.scalar(select(SosEvent.message).where(SosEvent.student_user_id == uid)) == "Help near home"
        assert db.scalar(select(Document.id).where(Document.owner_id == uid)) is not None

    assert client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD}).status_code == 401
    assert erase(admin, request_id).status_code == 409
    assert client.patch(f"/api/v1/admin/accounts/{uid}/status", headers=admin, json={"is_active": True}).status_code == 409
    listed = {row["request_id"]: row for row in client.get("/api/v1/auth/account/deletion-requests", headers=admin).json()}
    assert listed[request_id]["status"] == "erasure_anonymized"
    assert listed[request_id]["review_decision"] == "review_complete"
    # The original address is released and may be re-registered as a new, unrelated account.
    reused = client.post("/api/v1/admin/accounts", headers=admin, json={
        "email": email, "name": "New Person", "role": "Teacher", "campus_id": 1, "password": PASSWORD})
    assert reused.status_code == 201, reused.text
    assert reused.json()["id"] != uid

    with SessionLocal() as db:
        process_due(db, now=utcnow() + dt.timedelta(days=29))
        assert db.scalar(select(AccountErasureCase.status).where(AccountErasureCase.user_id == uid)) == "anonymized"
        process_due(db, now=utcnow() + dt.timedelta(days=31))
        case = db.scalar(select(AccountErasureCase).where(AccountErasureCase.user_id == uid))
        assert case.status == "completed" and case.completed_at is not None
        assert json.loads(case.summary)["retained_records"]["documents"] == 1
    with SessionLocal() as db:
        assert db.scalar(select(StaffLeave.reason).where(StaffLeave.user_id == uid)) == "[erased]"
        sos = db.scalar(select(SosEvent).where(SosEvent.student_user_id == uid))
        assert (sos.message, sos.latitude, sos.longitude) == ("", 0.0, 0.0)
        assert db.scalar(select(Document.id).where(Document.owner_id == uid)) is None
        completed = db.scalar(select(Audit).where(Audit.action == "ACCOUNT_RETENTION_COMPLETED",
                                                 Audit.resource == f"deletion-request:{request_id}"))
        assert completed is not None and "Medical" not in completed.details
    status = client.get(f"/api/v1/auth/account/deletion-requests/{request_id}/erasure", headers=admin)
    assert status.status_code == 200 and status.json()["status"] == "completed"


def test_zero_retention_completes_record_anonymization_immediately():
    admin = admin_headers()
    uid, _, request_id = requested_account(admin)
    review(admin, request_id, "review_complete")
    response = erase(admin, request_id, days=0)
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "completed"
    assert response.json()["summary"]["retained_records"]["leave"] == 1
    with SessionLocal() as db:
        assert db.scalar(select(StaffLeave.reason).where(StaffLeave.user_id == uid)) == "[erased]"
        executed = db.scalar(select(Audit).where(Audit.action == "ACCOUNT_ERASURE_EXECUTED",
                                                Audit.resource == f"deletion-request:{request_id}"))
        assert executed is not None and "@" not in executed.details and "Private Lane" not in executed.details


def test_reactivated_account_requires_a_new_deletion_request():
    admin = admin_headers()
    uid, _, request_id = requested_account(admin, with_records=False)
    review(admin, request_id, "review_complete")
    assert client.patch(f"/api/v1/admin/accounts/{uid}/status", headers=admin, json={"is_active": True}).status_code == 200
    assert erase(admin, request_id).status_code == 409
    with SessionLocal() as db:
        assert db.get(User, uid).name == "Erasure Candidate"
        assert db.scalar(select(AccountErasureCase).where(AccountErasureCase.user_id == uid)) is None
