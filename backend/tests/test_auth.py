from fastapi.testclient import TestClient
import pytest
from app.main import app
from app.database import SessionLocal
from app.models import User

client = TestClient(app)

def test_health():
    r=client.get("/health")
    assert r.status_code==200
    assert r.json()["status"]=="ok"

def test_student_login_and_dashboard():
    r=client.post("/api/v1/auth/login",json={
        "email":"student@gaintacademy.com",
        "password":"Password@123"
    })
    assert r.status_code==200
    token=r.json()["access_token"]
    d=client.get("/api/v1/dashboard",headers={"Authorization":f"Bearer {token}"})
    assert d.status_code==200
    assert d.json()["type"]=="student"

@pytest.mark.parametrize(
    ("email", "tenant_id", "institution_type"),
    [
        ("teacher@gaintacademy.com", 1, "UNIVERSITY"),
        ("school.teacher@gaintacademy.com", 2, "SCHOOL"),
        ("college.teacher@gaintacademy.com", 3, "COLLEGE"),
    ],
)
def test_demo_institution_credentials_are_tenant_scoped(email, tenant_id, institution_type):
    response = client.post("/api/v1/auth/login", json={
        "email": email,
        "password": "Password@123",
    })
    assert response.status_code == 200
    user = response.json()["user"]
    assert user["tenant_id"] == tenant_id
    assert user["institution"]["institution_type"] == institution_type

def test_parent_cannot_fetch_random_student():
    r=client.post("/api/v1/auth/login",json={
        "email":"parent@gaintacademy.com","password":"Password@123"
    })
    token=r.json()["access_token"]
    d=client.get("/api/v1/parents/children/999999/location",headers={"Authorization":f"Bearer {token}"})
    assert d.status_code==403


@pytest.mark.parametrize("home,prefix", [("school","school."), ("college","college."), ("university","")])
@pytest.mark.parametrize("role", ["admin","teacher","student","parent","accounts","hr","campus","auditor"])
@pytest.mark.parametrize("selected", ["school","college","university"])
def test_edition_login_matrix(home, prefix, role, selected):
    response = client.post("/api/v1/auth/login", json={
        "email": f"{prefix}{role}@gaintacademy.com",
        "password": "Password@123",
        "institution_type": selected,
    })
    assert response.status_code == (200 if home == selected else 403), response.text
    body = response.json()
    if home == selected:
        assert body["access_token"]
        assert body["user"]["institution"]["institution_type"] == home.upper()
    else:
        assert not {"access_token", "refresh_token", "challenge_token"}.intersection(body)


def test_invalid_edition_and_invalid_credentials():
    payload = {"email": "school.teacher@gaintacademy.com", "password": "Password@123"}
    assert client.post("/api/v1/auth/login", json={**payload, "institution_type": "other"}).status_code == 422
    assert client.post("/api/v1/auth/login", json={**payload, "password": "wrong", "institution_type": "college"}).status_code == 401
