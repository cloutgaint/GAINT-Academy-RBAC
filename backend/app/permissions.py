"""Granular, tenant-configurable permissions for every ERP operation.

Every API operation is registered in OPERATIONS with:
  audience    - roles whose data-scoping logic the handler implements. This is a
                hard ceiling: overrides can never extend an operation beyond it.
  permissions - (page, action) pairs; holding ANY of them (after overrides)
                authorizes the call.

Effective page permissions = built-in role policy (rbac.PAGE_POLICY)
  -> tenant role-level overrides -> tenant user-level overrides.
"""
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .database import get_db
from .models import User, Audit
from .rbac import ROLE_MENUS, page_permissions
from .security import current_user
from .tenancy_models import PermissionOverride

ADMIN = "Institution Admin"
TEACHER = "Teacher"
STUDENT = "Student"
PARENT = "Parent / Guardian"
ACCOUNTS = "Accounts"
HR = "HR"
CAMPUS = "Campus Admin"
AUDITOR = "Auditor"
ALL = frozenset(ROLE_MENUS)
ACADEMIC = frozenset({ADMIN, TEACHER, STUDENT, PARENT})

OP_DENIED = "You do not have permission for this operation"

# Every action that may appear in a policy or override.
KNOWN_ACTIONS = frozenset({
    "view", "create", "update", "delete", "approve", "export", "pay", "message",
    "track", "create_grievance", "request_leave", "manage_users", "submit",
    "publish", "manage_branding", "onboard",
})
MUTATING_ACTIONS = frozenset({"create", "update", "delete", "approve", "manage_users", "publish", "manage_branding", "onboard"})
# Roles that must stay read-only for institutional data whatever a tenant configures.
READ_ONLY_ROLES = frozenset({STUDENT, PARENT, AUDITOR})
ADMIN_ONLY_ACTIONS = frozenset({"manage_users", "manage_branding", "onboard"})
# Overrides that would lock every administrator out of recovery.
PROTECTED = {(ADMIN, "Users & Roles", "view"), (ADMIN, "Users & Roles", "manage_users"), (ADMIN, "Dashboard", "view")}

DASH = ("Dashboard", "view")


def _op(audience, *permissions, summary=""):
    return {"audience": frozenset(audience), "permissions": tuple(permissions), "summary": summary}


OPERATIONS = {
    "identity.self": _op(ALL, ("Identity & Documents","view"), summary="Own identity credential"),
    "identity.verify": _op({ADMIN,CAMPUS,TEACHER,HR}, ("Identity & Documents","track"), summary="Verify identity credential"),
    "documents.read": _op(ALL, ("Identity & Documents","view"), summary="Read scoped documents"),
    "documents.submit": _op(ALL-{AUDITOR}, ("Identity & Documents","submit"), summary="Submit own document"),
    "documents.review": _op({ADMIN}, ("Identity & Documents","approve"), summary="Review documents"),

    "transport.read": _op({ADMIN,CAMPUS,STUDENT,PARENT}, ("Transport","view"), summary="Read scoped vehicles and routes"),
    "transport.manage": _op({ADMIN,CAMPUS}, ("Transport","update"), summary="Manage transport and SOS"),
    "transport.history": _op({ADMIN,CAMPUS,STUDENT,PARENT}, ("Transport","update"), ("My Safety","view"), ("Live Location","view"), summary="Read authorized student history"),
    "transport.consent": _op({STUDENT,PARENT}, ("My Safety","view"), ("Live Location","view"), summary="Manage own or linked child consent"),
    "communication.read": _op(ALL, ("Notifications","view"), summary="Personal communication inbox and preferences"),
    "communication.send": _op({ADMIN,TEACHER,PARENT}, ("Communication","message"), ("Messages","message"), summary="Send scoped messages"),
    "compliance.read": _op({ADMIN,AUDITOR}, ("Audit","view"), ("Compliance","view"), ("Evidence","view"), ("Exception Reports","view"), ("Audit Trail","view"), summary="Read compliance records"),
    "compliance.manage": _op({ADMIN}, ("Audit","update"), summary="Manage compliance records"),
    "compliance.export": _op({ADMIN,AUDITOR}, ("Audit","export"), ("Export Reports","export"), summary="Export compliance report"),
    # Session-wide reads available to every signed-in role.
    "session.read": _op(ALL, DASH, summary="Navigation, dashboard, profile and module access"),
    "session.switch": _op(ALL, DASH, summary="List and switch authorized institution/campus scopes"),
    "notices.read": _op(ALL, DASH, summary="Read institution notices"),
    "notices.publish": _op({ADMIN}, ("Communication", "publish"), summary="Publish institution notice"),
    "institutions.read": _op(ALL, DASH, summary="Read current institution, branding and campuses"),
    "institutions.configure": _op({ADMIN}, ("Institution Settings", "update"), summary="Configure institution profile"),
    "institutions.onboard": _op({ADMIN}, ("Institution Settings", "onboard"), summary="Create and onboard a new institution"),
    "institutions.branding": _op({ADMIN}, ("Institution Settings", "manage_branding"), summary="Manage institution branding"),
    "campuses.manage": _op({ADMIN}, ("Institution Settings", "create"), ("Institution Settings", "update"), summary="Create or rename campuses"),
    "hierarchy.read": _op(ALL, DASH, summary="Read academic hierarchy"),
    "hierarchy.manage": _op({ADMIN}, ("Institution Settings", "update"), summary="Create, rename or remove hierarchy nodes"),
    "accounts.manage": _op({ADMIN}, ("Users & Roles", "manage_users"), summary="Accounts, guardian links, passwords, MFA, memberships, campus assignments"),
    "permissions.read": _op({ADMIN, AUDITOR}, ("Users & Roles", "manage_users"), ("Compliance", "view"), summary="Review permission policy and overrides"),
    "permissions.manage": _op({ADMIN}, ("Users & Roles", "manage_users"), summary="Grant or deny custom permissions"),
    "users.read": _op({ADMIN, CAMPUS, AUDITOR}, ("Users & Roles", "view"), ("Students", "view"), ("Staff", "view"), ("Audit Trail", "view"), summary="List accounts in scope"),
    "audit.read": _op({ADMIN, AUDITOR}, ("Audit", "view"), ("Audit Trail", "view"), summary="Read audit trail"),
    "records.access": _op(ALL, DASH, summary="Generic module records; page/action checked per module"),
    "module.action": _op(ALL, DASH, summary="Generic module actions; page/action checked per module"),
    "ai.chat": _op(ALL, DASH, summary="AI assistant"),
    # Safety
    "safety.location.share": _op({STUDENT}, ("My Safety", "view"), summary="Share own location / read own location"),
    "safety.sos": _op({STUDENT}, ("My Safety", "view"), summary="Raise SOS"),
    "safety.children": _op({PARENT}, ("My Children", "view"), summary="List linked children"),
    "safety.child.track": _op({PARENT}, ("Live Location", "track"), summary="Track linked child"),
    "safety.monitor": _op({ADMIN, CAMPUS}, ("Live Safety Map", "track"), ("Transport", "track"), summary="Campus live-location monitor"),
    "hr.read": _op({ADMIN, HR}, ("Staff", "view"), summary="Read HR records"),
    "hr.write": _op({ADMIN, HR}, ("Staff", "update"), summary="Manage HR records"),
    "hr.approve": _op({ADMIN}, ("Staff", "approve"), summary="Approve payroll"),
    # Finance
    "finance.manage": _op({ADMIN, ACCOUNTS}, ("Fees & Payments", "update"), ("Fees", "update"), summary="Manage fee structures and ledger"),
    "finance.report": _op({ADMIN, ACCOUNTS}, ("Fees & Payments", "export"), ("Finance Reports", "export"), summary="Finance reporting and receipts"),
    "finance.students": _op({ADMIN, ACCOUNTS}, ("Fees & Payments", "create"), ("Fees", "create"), summary="List billable students"),
    "finance.invoices.read": _op({ADMIN, ACCOUNTS, STUDENT, PARENT}, ("Fees & Payments", "view"), ("Fees", "view"), summary="Read fee invoices in scope"),
    "finance.invoices.create": _op({ADMIN, ACCOUNTS}, ("Fees & Payments", "create"), ("Fees", "create"), summary="Raise fee invoice"),
    "finance.receipts.create": _op({ADMIN, ACCOUNTS}, ("Fees & Payments", "approve"), ("Receipts", "create"), summary="Record manual payment receipt"),
    "finance.pay": _op({STUDENT, PARENT}, ("Fees", "pay"), summary="Start online payment"),
    # Operations
    "staff_leave.read": _op({ADMIN, HR, TEACHER}, ("Leave", "view"), ("Staff", "approve"), summary="Read staff leave"),
    "staff_leave.request": _op({TEACHER, HR}, ("Leave", "create"), summary="Request staff leave"),
    "staff_leave.decide": _op({ADMIN, HR}, ("Leave", "approve"), ("Staff", "approve"), summary="Approve or reject staff leave"),
    "library.read": _op({ADMIN, STUDENT}, ("Library", "view"), summary="Read library catalogue"),
    "library.manage": _op({ADMIN}, ("Library", "create"), summary="Add library copy"),
    "library.circulate": _op({ADMIN}, ("Library", "update"), summary="Issue or return library copy"),
    # Academic
    "academic.groups.read": _op(ACADEMIC | {CAMPUS}, DASH, summary="List academic groups in scope"),
    "academic.read": _op(ACADEMIC, DASH, summary="Read items, submissions, results and timetable in scope"),
    "academic.masters.read": _op(ALL, DASH, summary="Read subjects, courses and semester plans"),
    "academic.masters.manage": _op({ADMIN}, ("Academics", "create"), summary="Create subjects, courses, semester plans"),
    "academic.groups.create": _op({ADMIN}, ("Academics", "create"), summary="Create academic group"),
    "academic.groups.allocate": _op({ADMIN}, ("Academics", "update"), summary="Allocate teacher/student; place group in hierarchy"),
    "academic.roster.read": _op({ADMIN, TEACHER, CAMPUS}, ("Academics", "view"), ("My Students", "view"), ("Campus Attendance", "view"), summary="Read group roster"),
    "academic.attendance.read": _op(ACADEMIC | {CAMPUS}, ("Attendance", "view"), ("Campus Attendance", "view"), summary="Read attendance in scope"),
    "academic.attendance.mark": _op({ADMIN, TEACHER}, ("Attendance", "create"), summary="Mark attendance"),
    "academic.items.create": _op({ADMIN, TEACHER}, ("Homework", "create"), ("Assignments", "create"), ("Exams", "create"),
                                 ("Learning / LMS", "create"), ("Exams & Results", "create"), ("Timetable", "create"), summary="Create homework, assignment, exam or timetable item"),
    "academic.submit": _op({STUDENT}, ("Homework", "submit"), ("Assignments", "submit"), summary="Submit homework or assignment"),
    "academic.grade": _op({ADMIN, TEACHER}, ("Results", "update"), ("Exams & Results", "update"), summary="Grade submission or exam"),
    "academic.publish": _op({ADMIN}, ("Exams & Results", "approve"), summary="Publish grades"),
    "academic.reports.read": _op(ACADEMIC, ("Results", "view"), ("Exams & Results", "view"), summary="Read/download report cards"),
    "academic.timetable.manage": _op({ADMIN}, ("Timetable", "create"), summary="Schedule timetable slot"),
    "admissions.read": _op({ADMIN}, ("Admissions", "view"), summary="Read admissions"),
    "admissions.create": _op({ADMIN}, ("Admissions", "create"), summary="Register application"),
    "admissions.decide": _op({ADMIN}, ("Admissions", "approve"), summary="Approve/reject or enroll application"),
    "student_leave.read": _op({ADMIN, PARENT}, ("Students", "approve"), ("Leave Request", "view"), summary="Read student leave"),
    "student_leave.request": _op({PARENT}, ("Leave Request", "request_leave"), summary="Request student leave"),
    "student_leave.decide": _op({ADMIN}, ("Students", "approve"), summary="Approve/reject student leave"),
    "guardian.children": _op({PARENT}, ("My Children", "view"), summary="List linked children for requests"),
    # Phase 08–11 dedicated role workflows. Handler-level kind rules provide
    # the second authorization layer after these configurable page grants.
    "workflow.read": _op({ADMIN, TEACHER, STUDENT, PARENT, CAMPUS}, ("Events", "view"), summary="Read scoped operational workflows"),
    "workflow.write": _op({ADMIN, TEACHER, STUDENT, PARENT, CAMPUS}, ("Events", "create"), ("Communication", "create"),
                          ("Grievance", "create_grievance"), summary="Create and update permitted role workflows"),
    "workflow.profile": _op({STUDENT}, ("My Profile", "view"), summary="Read and update the signed-in student profile"),
    "workflow.push": _op({ADMIN, TEACHER, STUDENT, PARENT}, DASH, summary="Register or remove the signed-in user's notification device"),
    "workflow.admin": _op({ADMIN, CAMPUS}, ("Reports", "export"), summary="Institution workflow reporting and administration"),
}

# Item kinds -> pages a creator needs "create" on (teacher page, admin page).
ITEM_KIND_PAGES = {
    "Homework": ("Homework", "Learning / LMS"),
    "Assignments": ("Assignments", "Learning / LMS"),
    "Exams": ("Exams", "Exams & Results"),
    "Timetable": ("Timetable",),
}


def _overrides(db: Session, user) -> list:
    key = ("perm_overrides", user.tenant_id, user.role, user.id)
    cache = db.info.setdefault("perm_cache", {})
    if key not in cache:
        rows = db.scalars(select(PermissionOverride).where(
            PermissionOverride.tenant_id == user.tenant_id,
            PermissionOverride.role == user.role,
            (PermissionOverride.user_id.is_(None)) | (PermissionOverride.user_id == user.id),
        )).all()
        cache[key] = [(r.page, r.action, r.effect, r.user_id is not None) for r in rows]
    return cache[key]


def effective_page_permissions(db: Session, user, page: str) -> set:
    perms = set(page_permissions(user.role, page))
    if user.role not in ROLE_MENUS or page not in ROLE_MENUS[user.role]:
        return perms
    rows = _overrides(db, user)
    # Role-level first, then user-level wins.
    for level in (False, True):
        for p, action, effect, is_user in rows:
            if p != page or is_user != level:
                continue
            if effect == "grant":
                perms.add(action)
            else:
                perms.discard(action)
    if "view" not in perms:
        return set()
    return perms


def allowed(db: Session, user, page: str, action: str) -> bool:
    return action in effective_page_permissions(db, user, page)


def op_allowed(db: Session, user, name: str) -> bool:
    spec = OPERATIONS[name]
    if user.role not in spec["audience"]:
        return False
    return any(allowed(db, user, page, action) for page, action in spec["permissions"])


def default_roles(name: str) -> set:
    """Roles authorized for an operation with no overrides configured."""
    spec = OPERATIONS[name]
    return {r for r in spec["audience"] if any(action in page_permissions(r, page) for page, action in spec["permissions"])}


def require_op(name: str):
    if name not in OPERATIONS:
        raise KeyError(name)

    def dependency(user: User = Depends(current_user), db: Session = Depends(get_db)):
        if not op_allowed(db, user, name):
            raise HTTPException(403, OP_DENIED)
        return user

    dependency.operation = name
    dependency.__name__ = "require_op_" + name.replace(".", "_")
    return dependency


def ensure(db: Session, user, *pairs):
    if not any(allowed(db, user, page, action) for page, action in pairs):
        raise HTTPException(403, OP_DENIED)


def visible_menu(db: Session, user) -> list:
    return [p for p in ROLE_MENUS.get(user.role, ["Dashboard"]) if p == "Dashboard" or "view" in effective_page_permissions(db, user, p)]


def validate_override(role: str, page: str, action: str, effect: str):
    if role not in ROLE_MENUS:
        raise HTTPException(422, "Unknown role")
    if page == "Dashboard" or page not in ROLE_MENUS[role]:
        raise HTTPException(422, "Page is not part of this role's navigation")
    if action not in KNOWN_ACTIONS:
        raise HTTPException(422, "Unknown action")
    if (role, page, action) in PROTECTED and effect == "deny":
        raise HTTPException(422, "This permission protects administrator recovery and cannot be denied")
    if effect == "grant":
        if role in READ_ONLY_ROLES and action in MUTATING_ACTIONS:
            raise HTTPException(422, f"{role} is a read-only role and cannot receive '{action}'")
        if role != ADMIN and action in ADMIN_ONLY_ACTIONS:
            raise HTTPException(422, f"'{action}' is reserved for Institution Admin")


_COMMUNITY_PAGES=("K-Links","Webinars","Campus Tube","Photo Gallery","Feedback Surveys","Extra Curricular","Discussion Forum","Question Banks","Campus News","E-Circulars","Mailing Groups")
OPERATIONS.update({
    "community.read":_op(ALL,*[(page,"view") for page in _COMMUNITY_PAGES],summary="Read scoped catalogue content"),
    "community.write":_op({ADMIN,TEACHER,CAMPUS,STUDENT,PARENT},*[(page,"create") for page in _COMMUNITY_PAGES],("Discussion Forum","submit"),summary="Author permitted catalogue content"),
    "community.participate":_op(ALL-{AUDITOR},*[(page,"submit") for page in _COMMUNITY_PAGES],summary="Participate in scoped activities, feedback and discussions"),
    "community.birthdays":_op({ADMIN,TEACHER},("Birthday Greetings","view"),summary="Read eligible birthdays and queue authorized greetings"),
    "community.students.read":_op({ADMIN,CAMPUS,TEACHER,STUDENT,PARENT},("Students","view"),("My Students","view"),("My Children","view"),("My Profile","view"),summary="Read assigned student profiles"),
    "community.students.write":_op({ADMIN,CAMPUS,STUDENT},("Students","update"),("My Profile","view"),summary="Update an authorized student profile"),
    "community.staff.read":_op({ADMIN,CAMPUS,HR},("Staff","view"),summary="Read scoped staff directory"),

})


router = APIRouter(prefix="/api/v1/permissions", tags=["permissions"])


class OverrideIn(BaseModel):
    role: str
    user_id: Optional[int] = None
    page: str = Field(min_length=1, max_length=100)
    action: str = Field(min_length=1, max_length=40)
    effect: Literal["grant", "deny"]


def _role_matrix(db: Session, tenant_id: int, role: str) -> list:
    rows = db.scalars(select(PermissionOverride).where(PermissionOverride.tenant_id == tenant_id, PermissionOverride.role == role, PermissionOverride.user_id.is_(None))).all()
    by_page = {}
    for r in rows:
        by_page.setdefault(r.page, {})[r.action] = r.effect
    result = []
    for page in ROLE_MENUS[role]:
        if page == "Dashboard":
            continue
        base = sorted(page_permissions(role, page))
        eff = set(base)
        for action, effect in by_page.get(page, {}).items():
            (eff.add if effect == "grant" else eff.discard)(action)
        if "view" not in eff:
            eff = set()
        result.append({"page": page, "base": base, "overrides": by_page.get(page, {}), "effective": sorted(eff)})
    return result


@router.get("/catalog")
def catalog(user: User = Depends(require_op("permissions.read"))):
    return {
        "roles": list(ROLE_MENUS),
        "actions": sorted(KNOWN_ACTIONS),
        "read_only_roles": sorted(READ_ONLY_ROLES),
        "mutating_actions": sorted(MUTATING_ACTIONS),
        "admin_only_actions": sorted(ADMIN_ONLY_ACTIONS),
        "operations": [{"name": k, "summary": v["summary"], "audience": sorted(v["audience"]), "permissions": [list(p) for p in v["permissions"]], "default_roles": sorted(default_roles(k))} for k, v in sorted(OPERATIONS.items())],
    }


@router.get("/roles/{role}")
def role_matrix(role: str, user: User = Depends(require_op("permissions.read")), db: Session = Depends(get_db)):
    if role not in ROLE_MENUS:
        raise HTTPException(404, "Unknown role")
    return {"role": role, "pages": _role_matrix(db, user.tenant_id, role)}


@router.get("/overrides")
def list_overrides(user: User = Depends(require_op("permissions.read")), db: Session = Depends(get_db)):
    rows = db.scalars(select(PermissionOverride).where(PermissionOverride.tenant_id == user.tenant_id).order_by(PermissionOverride.role, PermissionOverride.page, PermissionOverride.action)).all()
    return [{"id": r.id, "role": r.role, "user_id": r.user_id, "page": r.page, "action": r.action, "effect": r.effect} for r in rows]


@router.put("/overrides")
def upsert_override(p: OverrideIn, user: User = Depends(require_op("permissions.manage")), db: Session = Depends(get_db)):
    validate_override(p.role, p.page, p.action, p.effect)
    if p.user_id is not None:
        from .tenancy import tenant_role_of
        if tenant_role_of(db, p.user_id, user.tenant_id) != p.role:
            raise HTTPException(404, "Account with this role not found in institution")
        if p.user_id == user.id and p.effect == "deny":
            raise HTTPException(422, "Administrators cannot restrict their own access")
    row = db.scalar(select(PermissionOverride).where(
        PermissionOverride.tenant_id == user.tenant_id, PermissionOverride.role == p.role,
        PermissionOverride.user_id.is_(None) if p.user_id is None else PermissionOverride.user_id == p.user_id,
        PermissionOverride.page == p.page, PermissionOverride.action == p.action))
    if row is None:
        row = PermissionOverride(tenant_id=user.tenant_id, role=p.role, user_id=p.user_id, page=p.page, action=p.action, effect=p.effect, created_by=user.id)
        db.add(row)
    else:
        row.effect = p.effect
    db.add(Audit(tenant_id=user.tenant_id, actor=user.email, action="PERMISSION_OVERRIDE", resource=f"role:{p.role}" + (f":user:{p.user_id}" if p.user_id else ""), details=f"{p.effect} {p.page}:{p.action}"))
    db.commit()
    db.info.pop("perm_cache", None)
    return {"id": row.id, "role": row.role, "user_id": row.user_id, "page": row.page, "action": row.action, "effect": row.effect}


@router.delete("/overrides/{oid}")
def delete_override(oid: int, user: User = Depends(require_op("permissions.manage")), db: Session = Depends(get_db)):
    row = db.scalar(select(PermissionOverride).where(PermissionOverride.id == oid, PermissionOverride.tenant_id == user.tenant_id))
    if not row:
        raise HTTPException(404, "Override not found")
    db.delete(row)
    db.add(Audit(tenant_id=user.tenant_id, actor=user.email, action="PERMISSION_OVERRIDE_REMOVE", resource=f"role:{row.role}", details=f"{row.page}:{row.action}"))
    db.commit()
    db.info.pop("perm_cache", None)
    return {"ok": True}


@router.get("/me")
def my_permissions(user: User = Depends(require_op("session.read")), db: Session = Depends(get_db)):
    pages = {p: sorted(effective_page_permissions(db, user, p)) for p in ROLE_MENUS[user.role]}
    return {"role": user.role, "pages": {k: v for k, v in pages.items() if v}, "operations": sorted(k for k in OPERATIONS if op_allowed(db, user, k))}
