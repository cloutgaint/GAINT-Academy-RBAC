from app.seed import DEMO_PASSWORD
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def login(email, password=DEMO_PASSWORD):
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return response.json()


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_refresh_tokens_rotate_and_logout_revokes():
    session = login("student@gaintacademy.com")
    assert session["refresh_token"]
    rotated = client.post("/api/v1/auth/refresh", json={"refresh_token": session["refresh_token"]})
    assert rotated.status_code == 200
    assert rotated.json()["refresh_token"] != session["refresh_token"]
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": session["refresh_token"]}).status_code == 401
    assert client.post("/api/v1/auth/logout", json={"refresh_token": rotated.json()["refresh_token"]}).status_code == 204
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": rotated.json()["refresh_token"]}).status_code == 401


def test_password_recovery_and_mfa_email_otp_flow():
    admin = login("admin@gaintacademy.com")
    created = client.post(
        "/api/v1/admin/accounts",
        headers=auth(admin["access_token"]),
        json={
            "email": "recovery-test@gaintacademy.com",
            "name": "Recovery Test",
            "role": "Teacher",
            "campus_id": 1,
            "password": "OriginalPass@123",
        },
    )
    assert created.status_code == 201, created.text
    account_id = created.json()["id"]

    forgot = client.post("/api/v1/auth/password/forgot", json={"email": "recovery-test@gaintacademy.com"})
    assert forgot.status_code == 202
    reset = client.post("/api/v1/auth/password/reset", json={
        "token": forgot.json()["debug_token"],
        "new_password": "RecoveredPass@123",
    })
    assert reset.status_code == 200
    assert client.post("/api/v1/auth/login", json={"email": "recovery-test@gaintacademy.com", "password": "OriginalPass@123"}).status_code == 401

    mfa = client.patch(
        f"/api/v1/admin/accounts/{account_id}/mfa",
        headers=auth(admin["access_token"]),
        json={"enabled": True},
    )
    assert mfa.status_code == 200
    challenge = login("recovery-test@gaintacademy.com", "RecoveredPass@123")
    assert challenge["mfa_required"] is True
    credentials = {"email": "recovery-test@gaintacademy.com", "password": "RecoveredPass@123"}
    denied = client.post("/api/v1/auth/login", json={**credentials, "institution_type": "school"})
    assert denied.status_code == 403
    assert "challenge_token" not in denied.json()
    edition_response = client.post("/api/v1/auth/login", json={**credentials, "institution_type": "university"})
    assert edition_response.status_code == 200, edition_response.text
    edition_challenge = edition_response.json()
    assert edition_challenge["mfa_required"] is True
    otp = {"challenge_token": edition_challenge["challenge_token"], "code": edition_challenge["debug_code"]}
    for wrong in ({}, {"institution_type": "school"}, {"institution_type": "college"}):
        rejected = client.post("/api/v1/auth/mfa/verify", json={**otp, **wrong})
        assert rejected.status_code == 401, rejected.text
        assert "access_token" not in rejected.json()
    accepted = client.post("/api/v1/auth/mfa/verify", json={**otp, "institution_type": "university"})
    assert accepted.status_code == 200, accepted.text
    assert accepted.json()["user"]["institution"]["institution_type"] == "UNIVERSITY"
    verified = client.post("/api/v1/auth/mfa/verify", json={
        "challenge_token": challenge["challenge_token"],
        "code": challenge["debug_code"],
    })
    assert verified.status_code == 200
    assert verified.json()["access_token"]
    assert client.post("/api/v1/auth/mfa/verify", json={
        "challenge_token": challenge["challenge_token"],
        "code": challenge["debug_code"],
    }).status_code == 401


def test_password_recovery_does_not_disclose_unknown_account():
    response = client.post("/api/v1/auth/password/forgot", json={"email": "missing@example.com"})
    assert response.status_code == 202
    assert "debug_token" not in response.json()


def test_account_deletion_request_requires_password_and_revokes_tokens():
    admin = login("admin@gaintacademy.com")
    new_account = client.post(
        "/api/v1/admin/accounts", headers=auth(admin["access_token"]),
        json={"email": "delete-request-test@gaintacademy.com", "name": "Deletion Request Test",
              "role": "Teacher", "campus_id": 1, "password": "DeleteTestPass@123"},
    )
    assert new_account.status_code == 201, new_account.text
    account = login("delete-request-test@gaintacademy.com", "DeleteTestPass@123")
    endpoint = "/api/v1/auth/account/deletion-request"
    invalid = client.post(endpoint, headers=auth(account["access_token"]),
                          json={"password": "incorrect", "confirmation": "DELETE MY ACCOUNT"})
    assert invalid.status_code == 401
    assert client.get("/api/v1/auth/me", headers=auth(account["access_token"])).status_code == 200
    invalid_confirmation = client.post(endpoint, headers=auth(account["access_token"]),
                          json={"password": "DeleteTestPass@123", "confirmation": "DELETE"})
    assert invalid_confirmation.status_code == 422
    requested = client.post(endpoint, headers=auth(account["access_token"]),
                            json={"password": "DeleteTestPass@123", "confirmation": "DELETE MY ACCOUNT"})
    assert requested.status_code == 202, requested.text
    assert requested.json()["status"] == "pending_retention_review"
    assert requested.json()["access_disabled"] is True
    reviews = "/api/v1/auth/account/deletion-requests"
    admin_headers = auth(admin["access_token"])
    listed = client.get(reviews, headers=admin_headers)
    assert listed.status_code == 200, listed.text
    row = next(item for item in listed.json() if item["resource"] == f"user:{new_account.json()['id']}")
    assert row["status"] == "pending_retention_review"
    review_url = f"{reviews}/{row['request_id']}/retention-review"
    decision = {"decision": "retain_pending", "policy_reference": "TEST-RETENTION", "rationale": "Retain records until approved review."}
    student_headers = auth(login("student@gaintacademy.com")["access_token"])
    assert client.get(reviews, headers=student_headers).status_code == 403
    assert client.post(review_url, headers=student_headers, json=decision).status_code == 403
    assert client.post(review_url, headers=admin_headers, json={**decision, "decision": "erase"}).status_code == 422
    assert client.post(f"{reviews}/2147483647/retention-review", headers=admin_headers, json=decision).status_code == 404
    reviewed = client.post(review_url, headers=admin_headers, json=decision)
    assert reviewed.status_code == 200, reviewed.text
    assert reviewed.json()["erasure_verified"] is False
    listed = client.get(reviews, headers=admin_headers)
    assert next(item for item in listed.json() if item["request_id"] == row["request_id"])["status"] == "review_recorded"
    assert client.get("/api/v1/auth/me", headers=auth(account["access_token"])).status_code == 401
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": account["refresh_token"]}).status_code == 401
    assert client.post("/api/v1/auth/login", json={"email": "delete-request-test@gaintacademy.com",
                                                   "password": "DeleteTestPass@123"}).status_code == 401
    assert client.post(endpoint, headers=auth(account["access_token"]),
                       json={"password": "DeleteTestPass@123", "confirmation": "DELETE MY ACCOUNT"}).status_code == 401


def test_institution_admin_cannot_self_delete_without_ownership_transfer():
    admin = login("admin@gaintacademy.com")
    request = client.post("/api/v1/auth/account/deletion-request", headers=auth(admin["access_token"]),
                          json={"password": DEMO_PASSWORD, "confirmation": "DELETE MY ACCOUNT"})
    assert request.status_code == 403
    assert client.get("/api/v1/auth/me", headers=auth(admin["access_token"])).status_code == 200


def test_retention_review_isolated_between_institutions():
    from app.database import SessionLocal
    from app.models import Audit, User
    from app.security import hash_password

    with SessionLocal() as db:
        other = User(email="retention-other-admin@example.test", name="Other Admin",
                     role="Institution Admin", tenant_id=987654, campus_id=1,
                     password_hash=hash_password("OtherAdminPass@123"), is_active=True)
        db.add(other)
        foreign = Audit(tenant_id=987654, actor="retention-test@example.test",
                        action="ACCOUNT_DELETION_REQUEST", resource="user:987654",
                        details="Synthetic isolation test")
        db.add(foreign)
        db.commit()
        foreign_id = foreign.id
    admin_headers = auth(login("admin@gaintacademy.com")["access_token"])
    other_headers = auth(login("retention-other-admin@example.test", "OtherAdminPass@123")["access_token"])
    endpoint = "/api/v1/auth/account/deletion-requests"
    local = client.get(endpoint, headers=admin_headers)
    assert local.status_code == 200, local.text
    assert all(row["request_id"] != foreign_id for row in local.json())
    decision = {"decision": "retain_pending", "policy_reference": "TEST-ISOLATION",
                "rationale": "Synthetic retention review for tenant isolation."}
    url = f"{endpoint}/{foreign_id}/retention-review"
    assert client.post(url, headers=admin_headers, json=decision).status_code == 404
    own = client.get(endpoint, headers=other_headers)
    assert own.status_code == 200, own.text
    assert any(row["request_id"] == foreign_id for row in own.json())
    assert client.post(url, headers=other_headers, json=decision).status_code == 200
