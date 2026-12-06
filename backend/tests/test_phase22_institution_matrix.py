"""Real API checks for all eight roles in three distinct institution tenants."""
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.database import SessionLocal
from app.main import app
from app.models import Campus, Institution, User
from app.rbac import ROLE_MENUS
from app.security import hash_password
from app.tenancy import HIERARCHY_LEVELS

KINDS = ("School", "College", "University")
ROLES = tuple(ROLE_MENUS)
API = "/api/v1"


@pytest.fixture(scope="module")
def institutions():
    tag = uuid4().hex[:10]
    first_tenant = int(tag[:6], 16) * 4 + 1000
    password = "InstitutionMatrix@12345"
    password_hash = hash_password(password)
    tenants, accounts, headers, nodes = {}, {}, {}, {}
    with SessionLocal() as db:
        for offset, kind in enumerate(KINDS):
            tenant = first_tenant + offset
            tenants[kind] = tenant
            db.add(Institution(id=tenant, name=f"{kind}-{tag}", kind=kind, academic_year="2026-27"))
            db.add(Campus(tenant_id=tenant, campus_code=1, name="Main"))
            for index, role in enumerate(ROLES):
                email = f"matrix-{tag}-{offset}-{index}@example.test"
                db.add(User(email=email, name=role, role=role, tenant_id=tenant, campus_id=1,
                            password_hash=password_hash, is_active=True))
                accounts[kind, role] = email
        db.commit()
    with TestClient(app) as client:
        for key, email in accounts.items():
            response = client.post(API + "/auth/login", json={"email": email, "password": password})
            assert response.status_code == 200, response.text
            headers[key] = {"Authorization": "Bearer " + response.json()["access_token"]}
        for kind in KINDS:
            response = client.post(API + "/hierarchy/nodes", headers=headers[kind, "Institution Admin"],
                                   json={"campus_id": 1, "level": HIERARCHY_LEVELS[kind][0],
                                         "code": tag, "name": kind + " private hierarchy"})
            assert response.status_code == 201, response.text
            nodes[kind] = response.json()["id"]
        yield client, tenants, headers, nodes


@pytest.mark.parametrize("kind", KINDS)
@pytest.mark.parametrize("role", ROLES)
def test_role_identity_hierarchy_and_cross_tenant_denial(institutions, kind, role):
    client, tenants, headers, nodes = institutions
    auth = headers[kind, role]
    response = client.get(API + "/auth/me", headers=auth)
    assert response.status_code == 200, response.text
    assert response.json()["tenant_id"] == tenants[kind]
    assert response.json()["role"] == role
    response = client.get(API + "/hierarchy", headers=auth)
    assert response.status_code == 200, response.text
    assert response.json()["kind"] == kind
    assert response.json()["levels"] == HIERARCHY_LEVELS[kind]
    assert {node["id"] for node in response.json()["nodes"]} == {nodes[kind]}
    other = KINDS[(KINDS.index(kind) + 1) % len(KINDS)]
    response = client.put(f"{API}/hierarchy/nodes/{nodes[other]}", headers=auth,
                          json={"code": "attempt", "name": "Unauthorized modification"})
    assert response.status_code == (404 if role == "Institution Admin" else 403), response.text
    response = client.post(API + "/session/switch", headers=auth, json={"tenant_id": tenants[other]})
    assert response.status_code == 403, response.text
    response = client.get(API + "/finance/students", headers=auth)
    assert response.status_code == (200 if role in {"Institution Admin", "Accounts"} else 403), response.text
