"""Phase 07 role-wise security tests.

1. Every /api/v1 route is guarded by a registered operation or explicitly
   allow-listed as public/self-service.
2. Default role access per operation matches the hand-written EXPECTED table
   (derived from the pre-registry require_roles guards).
3. Every guarded route x every role is exercised over HTTP.
"""
import re
import uuid
import pytest
from fastapi.routing import APIRoute, iter_route_contexts
from fastapi.testclient import TestClient

from app.main import app
from app.permissions import OPERATIONS, OP_DENIED, default_roles
from app.seed import DEMO_USERS, DEMO_PASSWORD

client = TestClient(app)
API = "/api/v1"

ADMIN, TEACHER, STUDENT, PARENT = "Institution Admin", "Teacher", "Student", "Parent / Guardian"
ACCOUNTS, HR, CAMPUS, AUDITOR = "Accounts", "HR", "Campus Admin", "Auditor"
ALL = {ADMIN, TEACHER, STUDENT, PARENT, ACCOUNTS, HR, CAMPUS, AUDITOR}
ACAD = {ADMIN, TEACHER, STUDENT, PARENT}

EXPECTED = {
    "community.read": ALL,
    "community.write": {ADMIN,CAMPUS,TEACHER,STUDENT,PARENT},
    "community.participate": ALL-{AUDITOR},
    "community.birthdays": {ADMIN,TEACHER},
    "community.students.read": {ADMIN,CAMPUS,TEACHER,STUDENT,PARENT},
    "community.students.write": {ADMIN,CAMPUS,STUDENT},
    "community.staff.read": {ADMIN,CAMPUS,HR},
    "identity.self": ALL, "identity.verify": {ADMIN,CAMPUS,TEACHER,HR},
    "documents.read": ALL, "documents.submit": ALL-{AUDITOR}, "documents.review": {ADMIN},

    "transport.read": {ADMIN,CAMPUS,STUDENT,PARENT},
    "transport.manage": {ADMIN,CAMPUS},
    "transport.history": {ADMIN,CAMPUS,STUDENT,PARENT},
    "transport.consent": {STUDENT,PARENT},
    "communication.read": ALL, "communication.send": {ADMIN,TEACHER,PARENT},
    "compliance.read": {ADMIN,AUDITOR}, "compliance.manage": {ADMIN}, "compliance.export": {ADMIN,AUDITOR},
    "hr.read": {ADMIN, HR}, "hr.write": {ADMIN, HR}, "hr.approve": {ADMIN},
    "session.read": ALL, "session.switch": ALL, "notices.read": ALL, "notices.publish": {ADMIN},
    "institutions.read": ALL, "institutions.configure": {ADMIN}, "institutions.onboard": {ADMIN},
    "institutions.branding": {ADMIN}, "campuses.manage": {ADMIN}, "hierarchy.read": ALL, "hierarchy.manage": {ADMIN},
    "accounts.manage": {ADMIN}, "permissions.read": {ADMIN, AUDITOR}, "permissions.manage": {ADMIN},
    "users.read": {ADMIN, CAMPUS, AUDITOR}, "audit.read": {ADMIN, AUDITOR},
    "records.access": ALL, "module.action": ALL, "ai.chat": ALL,
    "safety.location.share": {STUDENT}, "safety.sos": {STUDENT}, "safety.children": {PARENT},
    "safety.child.track": {PARENT}, "safety.monitor": {ADMIN, CAMPUS},
    "finance.manage": {ADMIN, ACCOUNTS}, "finance.report": {ADMIN, ACCOUNTS},
    "finance.students": {ADMIN, ACCOUNTS}, "finance.invoices.read": {ADMIN, ACCOUNTS, STUDENT, PARENT},
    "finance.invoices.create": {ADMIN, ACCOUNTS}, "finance.receipts.create": {ADMIN, ACCOUNTS}, "finance.pay": {STUDENT, PARENT},
    "staff_leave.read": {ADMIN, HR, TEACHER}, "staff_leave.request": {TEACHER, HR}, "staff_leave.decide": {ADMIN, HR},
    "library.read": {ADMIN, STUDENT}, "library.manage": {ADMIN}, "library.circulate": {ADMIN},
    "academic.groups.read": ACAD | {CAMPUS}, "academic.read": ACAD, "academic.masters.read": ALL,
    "academic.masters.manage": {ADMIN}, "academic.groups.create": {ADMIN}, "academic.groups.allocate": {ADMIN},
    "academic.roster.read": {ADMIN, TEACHER, CAMPUS}, "academic.attendance.read": ACAD | {CAMPUS},
    "academic.attendance.mark": {ADMIN, TEACHER}, "academic.items.create": {ADMIN, TEACHER}, "academic.submit": {STUDENT},
    "academic.grade": {ADMIN, TEACHER}, "academic.publish": {ADMIN}, "academic.reports.read": ACAD,
    "academic.timetable.manage": {ADMIN}, "admissions.read": {ADMIN}, "admissions.create": {ADMIN},
    "admissions.decide": {ADMIN}, "student_leave.read": {ADMIN, PARENT}, "student_leave.request": {PARENT},
    "student_leave.decide": {ADMIN}, "guardian.children": {PARENT},
    "workflow.read": ACAD | {CAMPUS}, "workflow.write": ACAD | {CAMPUS}, "workflow.profile": {STUDENT},
    "workflow.push": ACAD, "workflow.admin": {ADMIN,CAMPUS},
}

# No token needed (signature/credential flows) or authenticated self-service.
PUBLIC = {"/", "/health", "/api/v1/demo-accounts", "/api/v1/gateway/webhook", "/api/v1/communication/callbacks/{channel}"}
AUTH_PREFIX = "/api/v1/auth/"


def route_operation(route: APIRoute):
    stack = list(route.dependant.dependencies)
    while stack:
        dep = stack.pop()
        op = getattr(dep.call, "operation", None)
        if op:
            return op
        stack.extend(dep.dependencies)
    return None


def api_routes():
    # Included routers are lazy in current FastAPI. Effective contexts retain
    # mounted prefixes and inclusion-level dependency guards.
    return [r for r in iter_route_contexts(app.routes) if isinstance(r.original_route, APIRoute)]


def guarded_routes():
    out = []
    for r in api_routes():
        op = route_operation(r)
        if op:
            for m in sorted(r.methods - {"HEAD", "OPTIONS"}):
                out.append((m, r.path, op))
    return out


def login(email, password=DEMO_PASSWORD):
    r = client.post(API + "/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": "Bearer " + r.json()["access_token"]}


ROLE_EMAIL = {role: email for email, _, role in DEMO_USERS}


@pytest.fixture(scope="module")
def tokens():
    return {role: login(email) for role, email in ROLE_EMAIL.items()}


def me(h):
    return client.get(API + "/auth/me", headers=h).json()


def uniq(prefix="t"):
    return f"{prefix}-{uuid.uuid4().hex[:10]}"


# --------------------------------------------------------------- registry

def test_route_discovery_covers_openapi_contract():
    discovered = {(method.lower(), route.path_format) for route in api_routes() for method in route.methods}
    documented = {(method, path) for path, operations in app.openapi()["paths"].items()
                  for method in operations if method in {"get", "post", "put", "patch", "delete", "head", "options"}}
    assert documented <= discovered, documented - discovered


def test_every_route_is_guarded_or_allowlisted():
    unguarded = []
    for r in api_routes():
        if route_operation(r) or r.path in PUBLIC or r.path.startswith(AUTH_PREFIX):
            continue
        unguarded.append((sorted(r.methods), r.path))
    assert not unguarded, f"Routes without a registered operation guard: {unguarded}"


def test_every_operation_is_used_and_expected():
    used = {op for _, _, op in guarded_routes()}
    assert set(OPERATIONS) == set(EXPECTED), set(OPERATIONS) ^ set(EXPECTED)
    assert used == set(OPERATIONS), set(OPERATIONS) - used


@pytest.mark.parametrize("op", sorted(EXPECTED))
def test_default_role_access_matches_expected(op):
    assert default_roles(op) == EXPECTED[op]


def test_read_only_roles_cannot_mutate_by_default():
    mutating = {"create", "update", "delete", "approve", "manage_users", "publish", "manage_branding", "onboard"}
    from app.rbac import page_permissions
    for role in (AUDITOR, STUDENT, PARENT):
        for op, spec in OPERATIONS.items():
            if role in default_roles(op):
                held = [(p, a) for p, a in spec["permissions"] if a in page_permissions(role, p)]
                assert held and not any(a in mutating for _, a in held), (role, op, held)


# --------------------------------------------------------------- HTTP matrix

def concrete(path):
    path = path.replace("{page:path}", "Dashboard").replace("{action}", "approve").replace("{role}", "Teacher")
    return re.sub(r"\{[^}]+\}", "999999", path)


MATRIX = guarded_routes()


@pytest.mark.parametrize("method,path,op", MATRIX, ids=[f"{m} {p}" for m, p, _ in MATRIX])
def test_route_requires_authentication(method, path, op):
    r = client.request(method, concrete(path), json={} if method in {"POST", "PUT", "PATCH"} else None)
    assert r.status_code == 401


@pytest.mark.parametrize("method,path,op", MATRIX, ids=[f"{m} {p}" for m, p, _ in MATRIX])
def test_route_role_matrix(method, path, op, tokens):
    for role, headers in tokens.items():
        r = client.request(method, concrete(path), headers=headers, json={} if method in {"POST", "PUT", "PATCH"} else None)
        detail = r.json().get("detail") if r.headers.get("content-type", "").startswith("application/json") and isinstance(r.json(), dict) else None
        if role in EXPECTED[op]:
            assert not (r.status_code == 403 and detail == OP_DENIED), f"{role} wrongly denied {method} {path}"
            assert r.status_code != 401, f"{role} unauthenticated on {method} {path}"
        else:
            assert r.status_code == 403 and detail == OP_DENIED, f"{role} reached {method} {path}: {r.status_code} {r.text[:120]}"


def test_tampered_scope_token_rejected(tokens):
    import jwt
    from app.config import settings
    raw = tokens[TEACHER]["Authorization"][7:]
    payload = jwt.decode(raw, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    for change in ({"role": ADMIN}, {"tenant": 424242}, {"campus": 9898}):
        forged = jwt.encode({**payload, **change}, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
        assert client.get(API + "/auth/me", headers={"Authorization": "Bearer " + forged}).status_code == 401
    unsigned = jwt.encode({**payload, "role": ADMIN}, "wrong-secret-wrong-secret-wrong-secret!", algorithm=settings.ALGORITHM)
    assert client.get(API + "/auth/me", headers={"Authorization": "Bearer " + unsigned}).status_code == 401


# --------------------------------------------------------------- overrides

def put_override(h, **body):
    return client.put(API + "/permissions/overrides", headers=h, json=body)


def test_custom_permission_deny_and_grant(tokens):
    admin, teacher = tokens[ADMIN], tokens[TEACHER]
    created = []
    try:
        # Deny teacher homework creation: navigation still shows page, creation blocked by kind check.
        r = put_override(admin, role=TEACHER, page="Homework", action="create", effect="deny")
        assert r.status_code == 200, r.text
        created.append(r.json()["id"])
        access = client.get(API + "/module-access/Homework", headers=teacher).json()
        assert access["can_create"] is False
        # Deny view hides the page from navigation and module access.
        r = put_override(admin, role=TEACHER, page="Teacher Notes", action="view", effect="deny")
        created.append(r.json()["id"])
        assert "Teacher Notes" not in client.get(API + "/navigation", headers=teacher).json()["items"]
        assert client.get(API + "/module-access/Teacher Notes", headers=teacher).status_code == 403
        assert client.get(API + "/records", params={"module": "Teacher Notes"}, headers=teacher).status_code == 403
        # Grant teacher timetable creation (within audience? no: timetable.manage is admin-only audience).
        r = put_override(admin, role=TEACHER, page="Timetable", action="create", effect="grant")
        created.append(r.json()["id"])
        assert client.post(API + "/academic/groups/999999/slots", headers=teacher, json={}).json().get("detail") == OP_DENIED
        # Deny HR leave approval: decide operation blocked for HR.
        r = put_override(admin, role=HR, page="Leave", action="approve", effect="deny")
        created.append(r.json()["id"])
        assert client.put(API + "/operations/leave/999999", headers=tokens[HR], json={"status": "Approved"}).json()["detail"] == OP_DENIED
        # Grant Campus Admin delete on Assets: generic records honour it.
        r = put_override(admin, role=CAMPUS, page="Assets", action="delete", effect="grant")
        created.append(r.json()["id"])
        assert client.get(API + "/module-access/Assets", headers=tokens[CAMPUS]).json()["can_delete"] is True
        # Matrix reflects overrides; auditor may read it, not change it.
        matrix = client.get(API + "/permissions/roles/Teacher", headers=tokens[AUDITOR]).json()["pages"]
        hw = next(p for p in matrix if p["page"] == "Homework")
        assert "create" not in hw["effective"] and hw["overrides"]["create"] == "deny"
        assert put_override(tokens[AUDITOR], role=TEACHER, page="Homework", action="create", effect="grant").status_code == 403
    finally:
        for oid in created:
            client.delete(f"{API}/permissions/overrides/{oid}", headers=admin)
    assert client.get(API + "/module-access/Homework", headers=teacher).json()["can_create"] is True
    assert "Teacher Notes" in client.get(API + "/navigation", headers=teacher).json()["items"]


@pytest.mark.parametrize("body,status", [
    ({"role": STUDENT, "page": "Results", "action": "update", "effect": "grant"}, 422),  # read-only role
    ({"role": AUDITOR, "page": "Evidence", "action": "delete", "effect": "grant"}, 422),
    ({"role": PARENT, "page": "Results", "action": "approve", "effect": "grant"}, 422),
    ({"role": TEACHER, "page": "My Classes", "action": "manage_users", "effect": "grant"}, 422),  # admin-only
    ({"role": TEACHER, "page": "Users & Roles", "action": "view", "effect": "grant"}, 422),  # page not in menu
    ({"role": TEACHER, "page": "Dashboard", "action": "view", "effect": "deny"}, 422),
    ({"role": ADMIN, "page": "Users & Roles", "action": "manage_users", "effect": "deny"}, 422),  # lockout
    ({"role": TEACHER, "page": "Homework", "action": "teleport", "effect": "grant"}, 422),
    ({"role": "Superuser", "page": "Homework", "action": "view", "effect": "grant"}, 422),
])
def test_override_ceilings(tokens, body, status):
    assert put_override(tokens[ADMIN], **body).status_code == status


def test_user_level_override_beats_role_level(tokens):
    admin = tokens[ADMIN]
    teacher_id = me(tokens[TEACHER])["id"]
    ids = []
    try:
        ids.append(put_override(admin, role=TEACHER, page="Exams", action="create", effect="deny").json()["id"])
        assert client.get(API + "/module-access/Exams", headers=tokens[TEACHER]).json()["can_create"] is False
        r = put_override(admin, role=TEACHER, user_id=teacher_id, page="Exams", action="create", effect="grant")
        assert r.status_code == 200, r.text
        ids.append(r.json()["id"])
        assert client.get(API + "/module-access/Exams", headers=tokens[TEACHER]).json()["can_create"] is True
        # user_id must hold the role in this institution
        assert put_override(admin, role=HR, user_id=teacher_id, page="Leave", action="approve", effect="deny").status_code == 404
    finally:
        for oid in ids:
            client.delete(f"{API}/permissions/overrides/{oid}", headers=admin)


def test_overrides_are_tenant_scoped(tokens):
    admin = tokens[ADMIN]
    rows = client.get(API + "/permissions/overrides", headers=admin).json()
    assert all(isinstance(r["id"], int) for r in rows)
    assert client.delete(API + "/permissions/overrides/999999", headers=admin).status_code == 404


# --------------------------------------------------------------- campus restrictions

def create_campus(admin, name="Campus"):
    for _ in range(20):
        code = int(uuid.uuid4().int % 9000) + 100
        r = client.post(API + "/campuses", headers=admin, json={"campus_code": code, "name": f"{name} {code}"})
        if r.status_code == 200:
            return code
    raise AssertionError("could not create campus")


def create_account(admin, role, campus, email=None, password="CampusTest@12345"):
    email = email or f"{uniq(role.split()[0].lower())}@example.com"
    r = client.post(API + "/admin/accounts", headers=admin, json={"email": email, "name": email.split("@")[0], "role": role, "campus_id": campus, "password": password})
    assert r.status_code == 201, r.text
    return r.json()["id"], email, password


def test_campus_bound_roles_see_only_their_campus(tokens):
    admin = tokens[ADMIN]
    code = create_campus(admin, "North")
    cadmin_id, cadmin_email, pw = create_account(admin, CAMPUS, code)
    teacher_id, teacher_email, _ = create_account(admin, TEACHER, code)
    h = login(cadmin_email, pw)
    th = login(teacher_email, pw)
    # users: campus admin sees only campus accounts
    people = client.get(API + "/users", headers=h).json()
    assert people and all(p["campus_id"] == code for p in people)
    assert teacher_id in {p["id"] for p in people}
    assert me(tokens[STUDENT])["id"] not in {p["id"] for p in people}
    # records created on campus 1 are invisible
    rec = client.post(API + "/records", headers=tokens[CAMPUS], json={"module": "Visitors", "name": uniq("visitor"), "category": "General", "status": "Active", "code": "", "notes": ""})
    assert rec.status_code == 200, rec.text
    names = {r["name"] for r in client.get(API + "/records", params={"module": "Visitors"}, headers=h).json()}
    assert rec.json()["name"] not in names
    assert client.delete(f"{API}/records/{rec.json()['id']}", headers=h).status_code in {403, 404}
    # live locations: demo student is on campus 1
    assert all(x["student_id"] != me(tokens[STUDENT])["id"] for x in client.get(API + "/admin/live-locations", headers=h).json())
    # academic groups on campus 1 invisible to campus-2 admin and teacher; own-campus group visible to campus admin
    g1 = client.post(API + "/academic/groups", headers=admin, json={"code": uniq("G1"), "name": "Campus one", "academic_year": "2026-27", "campus_id": 1}).json()["id"]
    g2 = client.post(API + "/academic/groups", headers=admin, json={"code": uniq("G2"), "name": "Campus two", "academic_year": "2026-27", "campus_id": code}).json()["id"]
    visible = {g["id"] for g in client.get(API + "/academic/groups", headers=h).json()}
    assert g2 in visible and g1 not in visible
    assert client.get(f"{API}/academic/groups/{g1}/attendance", headers=h).status_code == 404
    assert client.get(f"{API}/academic/groups/{g2}/attendance", headers=h).status_code == 200
    assert client.get(f"{API}/academic/groups/{g2}/students", headers=h).status_code == 200
    # Campus admin may not read homework/submission content
    assert client.get(f"{API}/academic/groups/{g2}/items", params={"kind": "Homework"}, headers=h).json()["detail"] == OP_DENIED
    # teacher cannot be allocated across campuses
    assert client.post(f"{API}/academic/groups/{g1}/allocations", headers=admin, json={"user_id": teacher_id}).status_code == 404
    assert client.post(f"{API}/academic/groups/{g2}/allocations", headers=admin, json={"user_id": teacher_id}).status_code == 201
    assert {g["id"] for g in client.get(API + "/academic/groups", headers=th).json()} == {g2}
    # campuses list is scoped
    assert [c["campus_code"] for c in client.get(API + "/campuses", headers=h).json()] == [code]
    # hierarchy read scoped to campus
    assert all(n["campus_id"] == code for n in client.get(API + "/hierarchy", headers=h).json()["nodes"])


def test_campus_assignment_switch_and_primary_move(tokens):
    admin = tokens[ADMIN]
    a, b = create_campus(admin, "East"), create_campus(admin, "West")
    uid, email, pw = create_account(admin, CAMPUS, a)
    h = login(email, pw)
    assert {s["campus_id"] for s in client.get(API + "/session/scopes", headers=h).json()["scopes"]} == {a}
    assert client.post(API + "/session/switch", headers=h, json={"tenant_id": 1, "campus_id": b}).status_code == 403
    r = client.post(API + "/admin/campus-assignments", headers=admin, json={"user_id": uid, "campus_code": b})
    assert r.status_code == 201, r.text
    assert client.post(API + "/admin/campus-assignments", headers=admin, json={"user_id": uid, "campus_code": b}).status_code == 409
    assert client.post(API + "/admin/campus-assignments", headers=admin, json={"user_id": uid, "campus_code": 99999}).status_code == 422
    assert client.post(API + "/admin/campus-assignments", headers=admin, json={"user_id": me(tokens[STUDENT])["id"], "campus_code": b}).status_code == 404
    sw = client.post(API + "/session/switch", headers=h, json={"tenant_id": 1, "campus_id": b})
    assert sw.status_code == 200, sw.text
    hb = {"Authorization": "Bearer " + sw.json()["access_token"]}
    assert me(hb)["campus_id"] == b and me(hb)["role"] == CAMPUS
    assert [c["campus_code"] for c in client.get(API + "/campuses", headers=hb).json()] == [b]
    # Last switched scope is reused at next login
    assert me(login(email, pw))["campus_id"] == b
    # Removing the assignment invalidates the switched token
    aid = next(x["id"] for x in client.get(API + "/admin/campus-assignments", headers=admin).json() if x["user_id"] == uid and x["campus_code"] == b)
    assert client.delete(f"{API}/admin/campus-assignments/{aid}", headers=admin).status_code == 200
    assert client.get(API + "/auth/me", headers=hb).status_code == 401
    assert me(login(email, pw))["campus_id"] == a
    # Moving the primary campus invalidates existing sessions
    h = login(email, pw)
    assert client.put(f"{API}/admin/accounts/{uid}/campus", headers=admin, json={"campus_id": b}).status_code == 200
    assert client.get(API + "/auth/me", headers=h).status_code == 401
    assert me(login(email, pw))["campus_id"] == b
    assert client.put(f"{API}/admin/accounts/{me(admin)['id']}/campus", headers=admin, json={"campus_id": b}).status_code == 404


# --------------------------------------------------------------- multi-institution

def test_onboarding_membership_switching_and_isolation(tokens):
    admin = tokens[ADMIN]
    admin_me = me(admin)
    name = uniq("Riverside College")
    r = client.post(API + "/institutions", headers=admin, json={"name": name, "kind": "College", "academic_year": "2026-27"})
    assert r.status_code == 201, r.text
    tenant = r.json()["tenant_id"]
    assert r.json()["status"] == "Onboarding"
    # non-admins cannot onboard
    assert client.post(API + "/institutions", headers=tokens[HR], json={"name": "X", "kind": "School", "academic_year": "1"}).status_code == 403
    scopes = client.get(API + "/session/scopes", headers=admin).json()["scopes"]
    assert any(s["tenant_id"] == tenant and s["role"] == ADMIN for s in scopes)
    sw = client.post(API + "/session/switch", headers=admin, json={"tenant_id": tenant})
    assert sw.status_code == 200, sw.text
    a2 = {"Authorization": "Bearer " + sw.json()["access_token"]}
    assert me(a2)["tenant_id"] == tenant and me(a2)["role"] == ADMIN and me(a2)["id"] == admin_me["id"]
    # tenant isolation: tenant-1 data invisible in new tenant
    assert client.get(API + "/records", params={"module": "Students"}, headers=a2).json() == []
    assert all(u["id"] != me(tokens[STUDENT])["id"] for u in client.get(API + "/users", headers=a2).json())
    assert client.get(API + "/academic/groups", headers=a2).json() == []
    assert client.get(API + "/finance/invoices", headers=a2).json() == []
    assert all(a["action"] in {"INSTITUTION_ONBOARD_START", "SCOPE_SWITCH_IN"} for a in client.get(API + "/audit", headers=a2).json())
    # onboarding gate
    ob = client.get(API + "/institutions/current/onboarding", headers=a2).json()
    assert ob["status"] == "Onboarding" and {s["key"]: s["done"] for s in ob["steps"]}["campuses"] is True
    assert client.post(API + "/institutions/current/onboarding/complete", headers=a2).status_code == 409
    # hierarchy follows College levels
    assert client.post(API + "/hierarchy/nodes", headers=a2, json={"campus_id": 1, "level": "Grade", "code": "G1", "name": "Grade 1"}).status_code == 422
    dept = client.post(API + "/hierarchy/nodes", headers=a2, json={"campus_id": 1, "level": "Department", "code": "CSE", "name": "Computer Science"})
    assert dept.status_code == 201, dept.text
    assert client.post(API + "/hierarchy/nodes", headers=a2, json={"campus_id": 1, "parent_id": dept.json()["id"], "level": "Section", "code": "A", "name": "A"}).status_code == 422
    prog = client.post(API + "/hierarchy/nodes", headers=a2, json={"campus_id": 1, "parent_id": dept.json()["id"], "level": "Program", "code": "BTECH", "name": "B.Tech"}).json()
    year = client.post(API + "/hierarchy/nodes", headers=a2, json={"campus_id": 1, "parent_id": prog["id"], "level": "Year", "code": "Y1", "name": "Year 1"}).json()
    sec = client.post(API + "/hierarchy/nodes", headers=a2, json={"campus_id": 1, "parent_id": year["id"], "level": "Section", "code": "A", "name": "Section A"}).json()
    # kind is locked while a hierarchy exists
    assert client.put(API + "/institutions/current", headers=a2, json={"name": name, "kind": "School", "academic_year": "2026-27"}).status_code == 409
    # cannot delete non-leaf
    assert client.delete(f"{API}/hierarchy/nodes/{prog['id']}", headers=a2).status_code == 409
    # group placement at leaf only
    g = client.post(API + "/academic/groups", headers=a2, json={"code": "CSE-A", "name": "CSE A", "academic_year": "2026-27", "campus_id": 1}).json()["id"]
    assert client.put(f"{API}/academic/groups/{g}/placement", headers=a2, json={"node_id": year["id"]}).status_code == 422
    assert client.put(f"{API}/academic/groups/{g}/placement", headers=a2, json={"node_id": sec["id"]}).status_code == 200
    # tenant-1 admin token cannot touch tenant-2 nodes / groups
    assert client.put(f"{API}/hierarchy/nodes/{sec['id']}", headers=admin, json={"code": "Z", "name": "Z"}).status_code == 404
    assert client.put(f"{API}/academic/groups/{g}/placement", headers=admin, json={"node_id": None}).status_code == 404
    # people: home account in new tenant + cross-institution member
    staff_id, staff_email, staff_pw = create_account(a2, TEACHER, 1)
    staff_h = login(staff_email, staff_pw)
    assert client.get(API + "/auth/me", headers=staff_h).json()["detail"] == "Institution onboarding is in progress"
    hr_email = ROLE_EMAIL[HR]
    m = client.post(API + "/admin/memberships", headers=a2, json={"email": hr_email, "role": "Accounts", "campus_id": 1})
    assert m.status_code == 201, m.text
    assert client.post(API + "/admin/memberships", headers=a2, json={"email": hr_email, "role": "Accounts", "campus_id": 1}).status_code == 409
    assert client.post(API + "/admin/memberships", headers=a2, json={"email": "nobody@example.com", "role": "HR", "campus_id": 1}).status_code == 404
    assert client.post(API + "/admin/memberships", headers=a2, json={"email": ROLE_EMAIL[TEACHER], "role": ADMIN, "campus_id": 1}).status_code == 422
    assert client.post(API + "/admin/memberships", headers=a2, json={"email": ROLE_EMAIL[TEACHER], "role": STUDENT, "campus_id": 1}).status_code == 422
    assert client.post(API + "/admin/memberships", headers=a2, json={"email": staff_email, "role": HR, "campus_id": 1}).status_code == 404
    # member cannot switch in before activation
    hr = tokens[HR]
    assert client.post(API + "/session/switch", headers=hr, json={"tenant_id": tenant}).status_code == 403
    # complete onboarding
    done = client.post(API + "/institutions/current/onboarding/complete", headers=a2)
    assert done.status_code == 200, done.text
    assert client.get(API + "/auth/me", headers=staff_h).status_code == 200
    # HR switches in as Accounts in the new tenant
    sw = client.post(API + "/session/switch", headers=hr, json={"tenant_id": tenant})
    assert sw.status_code == 200, sw.text
    hr2 = {"Authorization": "Bearer " + sw.json()["access_token"]}
    who = me(hr2)
    assert who["tenant_id"] == tenant and who["role"] == "Accounts"
    assert client.get(API + "/finance/students", headers=hr2).status_code == 200
    assert client.get(API + "/operations/leave", headers=hr2).json()["detail"] == OP_DENIED  # HR power not carried over
    assert client.get(API + "/finance/students", headers=hr).json()["detail"] == OP_DENIED  # home token unchanged
    # audit trail of both tenants records the switch
    assert any(a["action"] == "SCOPE_SWITCH_IN" and a["actor"] == hr_email for a in client.get(API + "/audit", headers=a2).json())
    # switching back home
    back = client.post(API + "/session/switch", headers=hr2, json={"tenant_id": 1})
    assert back.status_code == 200 and me({"Authorization": "Bearer " + back.json()["access_token"]})["role"] == HR
    # role change / deactivation revokes the switched token immediately
    assert client.patch(f"{API}/admin/memberships/{m.json()['id']}", headers=a2, json={"role": "Auditor"}).status_code == 200
    assert client.get(API + "/auth/me", headers=hr2).status_code == 401
    sw = client.post(API + "/session/switch", headers=hr, json={"tenant_id": tenant})
    hr3 = {"Authorization": "Bearer " + sw.json()["access_token"]}
    assert me(hr3)["role"] == "Auditor"
    assert client.patch(f"{API}/admin/memberships/{m.json()['id']}", headers=a2, json={"is_active": False}).status_code == 200
    assert client.get(API + "/auth/me", headers=hr3).status_code == 401
    assert client.post(API + "/session/switch", headers=hr, json={"tenant_id": tenant}).status_code == 403
    # an admin of tenant 2 cannot manage tenant-1 membership rows or demote the onboarding admin
    own = next(x for x in client.get(API + "/admin/memberships", headers=a2).json() if x["role"] == ADMIN)
    assert client.patch(f"{API}/admin/memberships/{own['id']}", headers=a2, json={"is_active": False}).status_code == 422
    assert client.patch(f"{API}/admin/memberships/{own['id']}", headers=admin, json={"is_active": False}).status_code == 404
    # institution list shows both, current first
    insts = client.get(API + "/institutions", headers=admin).json()
    assert insts[0]["current"] and insts[0]["id"] == 1 and tenant in {i["id"] for i in insts}
    # unauthorized tenant switch
    assert client.post(API + "/session/switch", headers=tokens[STUDENT], json={"tenant_id": tenant}).status_code == 403
    assert client.post(API + "/session/switch", headers=tokens[STUDENT], json={"tenant_id": 1}).status_code == 200
    # restore the admin's home scope preference for later logins
    assert client.post(API + "/session/switch", headers=a2, json={"tenant_id": 1}).status_code == 200


def test_scoped_identity_is_read_only():
    from app.tenancy import ScopedUser
    from app.models import User
    u = User(id=5, email="a@b.c", name="A", role="HR", tenant_id=1, campus_id=1, password_hash="x", is_active=True)
    s = ScopedUser(u, 9, 2, "Accounts")
    assert (s.tenant_id, s.campus_id, s.role, s.email) == (9, 2, "Accounts", "a@b.c")
    with pytest.raises(AttributeError):
        s.tenant_id = 1
    s.name = "B"
    assert u.name == "B" and u.tenant_id == 1 and u.role == "HR"


# --------------------------------------------------------------- branding

PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="


def test_branding_validation_and_contrast(tokens):
    admin = tokens[ADMIN]
    bad = [
        {"primary_color": "red"},
        {"primary_color": "#12345"},
        {"logo_data_url": "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="},
        {"logo_data_url": "javascript:alert(1)"},
        {"logo_data_url": "data:image/png;base64,/9j/4AAQSkZJRg=="},  # JPEG bytes declared as PNG
        {"logo_data_url": "data:image/png;base64,***"},
    ]
    for b in bad:
        assert client.put(API + "/institutions/current/branding", headers=admin, json=b).status_code == 422, b
    big = "data:image/png;base64," + __import__("base64").b64encode(b"\x89PNG\r\n\x1a\n" + b"0" * 160_000).decode()
    assert client.put(API + "/institutions/current/branding", headers=admin, json={"logo_data_url": big}).status_code in {413, 422}
    r = client.put(API + "/institutions/current/branding", headers=admin, json={"display_name": "GAINT", "tagline": "Learn", "primary_color": "#FFD400", "accent_color": "#0B3D91", "logo_data_url": PNG})
    assert r.status_code == 200, r.text
    assert r.json()["on_primary"] == "#111827" and r.json()["on_accent"] == "#ffffff"
    assert client.get(API + "/institutions/current/branding", headers=tokens[STUDENT]).json()["primary_color"] == "#ffd400"
    assert client.put(API + "/institutions/current/branding", headers=tokens[CAMPUS], json={}).status_code == 403
    client.put(API + "/institutions/current/branding", headers=admin, json={})


def test_school_and_university_hierarchy_levels(tokens):
    from app.tenancy import HIERARCHY_LEVELS
    assert HIERARCHY_LEVELS["School"][-1] == HIERARCHY_LEVELS["College"][-1] == HIERARCHY_LEVELS["University"][-1] == "Section"
    assert HIERARCHY_LEVELS["University"][:2] == ["Faculty", "Department"]
    admin = tokens[ADMIN]
    r = client.post(API + "/institutions", headers=admin, json={"name": uniq("Hill School"), "kind": "School", "academic_year": "2026-27"})
    tenant = r.json()["tenant_id"]
    a2 = {"Authorization": "Bearer " + client.post(API + "/session/switch", headers=admin, json={"tenant_id": tenant}).json()["access_token"]}
    h = client.get(API + "/hierarchy", headers=a2).json()
    assert h["levels"] == ["Stage", "Grade", "Section"]
    stage = client.post(API + "/hierarchy/nodes", headers=a2, json={"campus_id": 1, "level": "Stage", "code": "PRI", "name": "Primary"}).json()
    grade = client.post(API + "/hierarchy/nodes", headers=a2, json={"campus_id": 1, "parent_id": stage["id"], "level": "Grade", "code": "G1", "name": "Grade 1"}).json()
    assert client.post(API + "/hierarchy/nodes", headers=a2, json={"campus_id": 1, "parent_id": grade["id"], "level": "Section", "code": "A", "name": "A"}).status_code == 201
    assert client.post(API + "/hierarchy/nodes", headers=a2, json={"campus_id": 1, "parent_id": grade["id"], "level": "Section", "code": "A", "name": "Dup"}).status_code == 409
    # switch back home so later tests see tenant 1 by default for this admin
    client.post(API + "/session/switch", headers=a2, json={"tenant_id": 1})


@pytest.mark.parametrize("claim",["exp","sub","cv","tenant","campus","role"])
def test_required_access_token_claims(tokens,claim):
    import jwt
    from app.config import settings
    raw=tokens[ADMIN]["Authorization"].split(" ",1)[1]
    payload=jwt.decode(raw,settings.SECRET_KEY,algorithms=[settings.ALGORITHM])
    payload.pop(claim)
    token=jwt.encode(payload,settings.SECRET_KEY,algorithm=settings.ALGORITHM)
    assert client.get(API+"/auth/me",headers={"Authorization":"Bearer "+token}).status_code==401
