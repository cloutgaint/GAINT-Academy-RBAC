from fastapi.testclient import TestClient
from app.main import app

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

def test_parent_cannot_fetch_random_student():
    r=client.post("/api/v1/auth/login",json={
        "email":"parent@gaintacademy.com","password":"Password@123"
    })
    token=r.json()["access_token"]
    d=client.get("/api/v1/parents/children/999999/location",headers={"Authorization":f"Bearer {token}"})
    assert d.status_code==403


def test_protected_endpoints_require_authentication():
    for path in ("/api/v1/auth/me", "/api/v1/dashboard", "/api/v1/records", "/api/v1/audit"):
        assert client.get(path).status_code == 401


def test_invalid_token_rejected():
    assert client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid"}).status_code == 401


import pytest
from app.seed import DEMO_USERS, DEMO_PASSWORD

@pytest.mark.parametrize("email,name,role", DEMO_USERS)
def test_role_session_and_navigation(email, name, role):
    response = client.post("/api/v1/auth/login", json={"email": email, "password": DEMO_PASSWORD})
    assert response.status_code == 200
    headers = {"Authorization": "Bearer " + response.json()["access_token"]}
    assert client.get("/api/v1/auth/me", headers=headers).json()["role"] == role
    assert client.get("/api/v1/navigation", headers=headers).json()["role"] == role
    assert client.get("/api/v1/dashboard", headers=headers).status_code == 200
