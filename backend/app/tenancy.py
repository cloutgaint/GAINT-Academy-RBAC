"""Phase 06: multi-institution membership, authorized scope switching,
onboarding, kind-specific hierarchy, campus assignment and branding."""
import base64
import binascii
import re
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, object_session

from .database import get_db
from .models import User, Audit, Institution, Campus, AcademicGroup, utcnow
from .rbac import ROLE_MENUS
from .tenancy_models import (
    InstitutionMembership, CampusAssignment, ActiveScope, HierarchyNode,
    GroupPlacement, InstitutionBranding, InstitutionOnboarding,
)

ADMIN = "Institution Admin"
MEMBERSHIP_ROLES = [r for r in ROLE_MENUS if r not in {ADMIN, "Student"}]
HIERARCHY_LEVELS = {
    "School": ["Stage", "Grade", "Section"],
    "College": ["Department", "Program", "Year", "Section"],
    "University": ["Faculty", "Department", "Program", "Semester", "Section"],
}
MAX_TENANT_ID = 2**31 - 1
LEGACY_CAMPUS = 1


# ---------------------------------------------------------------- scope model

class ScopedUser:
    """A signed-in user acting in a non-home institution/campus/role.

    Reads of tenant_id/campus_id/role return the active scope; every other
    attribute (and every write) goes to the real, session-attached User row.
    Scope attributes are read-only so no handler can persist them onto the
    user's home record by accident.
    """
    _SCOPE = ("tenant_id", "campus_id", "role")

    def __init__(self, user: User, tenant_id: int, campus_id: int, role: str):
        object.__setattr__(self, "_user", user)
        object.__setattr__(self, "_scope", {"tenant_id": tenant_id, "campus_id": campus_id, "role": role})

    def __getattr__(self, name):
        scope = object.__getattribute__(self, "_scope")
        if name in scope:
            return scope[name]
        return getattr(object.__getattribute__(self, "_user"), name)

    def __setattr__(self, name, value):
        if name in ScopedUser._SCOPE:
            raise AttributeError("Active scope is read-only")
        setattr(object.__getattribute__(self, "_user"), name, value)

    @property
    def home_tenant_id(self):
        return object.__getattribute__(self, "_user").tenant_id


def home_user(user) -> User:
    return object.__getattribute__(user, "_user") if isinstance(user, ScopedUser) else user


def campus_exists(db: Session, tenant_id: int, code: int) -> bool:
    return code == LEGACY_CAMPUS or db.scalar(select(Campus.id).where(Campus.tenant_id == tenant_id, Campus.campus_code == code)) is not None


def active_membership(db: Session, user_id: int, tenant_id: int):
    return db.scalar(select(InstitutionMembership).where(
        InstitutionMembership.user_id == user_id, InstitutionMembership.tenant_id == tenant_id,
        InstitutionMembership.is_active.is_(True)))


def tenant_role_of(db: Session, user_id: int, tenant_id: int) -> Optional[str]:
    """Role the user holds in a tenant (home account or active membership)."""
    u = db.get(User, user_id)
    if not u or not u.is_active:
        return None
    if u.tenant_id == tenant_id:
        return u.role
    m = active_membership(db, user_id, tenant_id)
    return m.role if m else None


def campuses_of(db: Session, user_id: int, tenant_id: int) -> set:
    u = db.get(User, user_id)
    if not u or not u.is_active:
        return set()
    if u.tenant_id == tenant_id:
        primary = {u.campus_id}
    else:
        m = active_membership(db, user_id, tenant_id)
        if not m:
            return set()
        primary = {m.campus_id}
    extra = set(db.scalars(select(CampusAssignment.campus_code).where(CampusAssignment.user_id == user_id, CampusAssignment.tenant_id == tenant_id)).all())
    return primary | extra


def scope_allowed(db: Session, user: User, tenant_id: int, campus_id: int, role: str) -> bool:
    return tenant_role_of(db, user.id, tenant_id) == role and campus_id in campuses_of(db, user.id, tenant_id)


def onboarding_status(db: Session, tenant_id: int) -> str:
    row = db.get(InstitutionOnboarding, tenant_id)
    return row.status if row else "Active"


def ensure_tenant_open(db: Session, tenant_id: int, role: str):
    if role != ADMIN and onboarding_status(db, tenant_id) != "Active":
        raise HTTPException(403, "Institution onboarding is in progress")


def apply_token_scope(db: Session, user: User, payload: dict):
    """Validate the scope embedded in an access token; called by current_user."""
    scope = (payload.get("tenant"), payload.get("campus"), payload.get("role"))
    if scope == (user.tenant_id, user.campus_id, user.role):
        ensure_tenant_open(db, user.tenant_id, user.role)
        return user
    tenant, campus, role = scope
    if not isinstance(tenant, int) or not isinstance(campus, int) or not isinstance(role, str) or not scope_allowed(db, user, tenant, campus, role):
        raise HTTPException(401, "Account scope changed; sign in again")
    ensure_tenant_open(db, tenant, role)
    return ScopedUser(user, tenant, campus, role)


def token_scope(user) -> tuple:
    """Scope for a new access token: explicit scope, else last switched scope, else home."""
    if isinstance(user, ScopedUser):
        return user.tenant_id, user.campus_id, user.role
    db = object_session(user)
    if db is not None:
        pref = db.get(ActiveScope, user.id)
        if pref is not None:
            try:
                ok = scope_allowed(db, user, pref.tenant_id, pref.campus_id, pref.role)
            except Exception:
                ok = False
            if ok:
                return pref.tenant_id, pref.campus_id, pref.role
    return user.tenant_id, user.campus_id, user.role


def institution_name(db: Session, tenant_id: int) -> str:
    row = db.get(Institution, tenant_id)
    return row.name if row else "GAINT Academy"


def available_scopes(db: Session, user: User) -> list:
    user = home_user(user)
    entries = [(user.tenant_id, user.role, "home")]
    for m in db.scalars(select(InstitutionMembership).where(InstitutionMembership.user_id == user.id, InstitutionMembership.is_active.is_(True)).order_by(InstitutionMembership.tenant_id)).all():
        if m.tenant_id != user.tenant_id:
            entries.append((m.tenant_id, m.role, "membership"))
    result = []
    for tenant, role, source in entries:
        status = onboarding_status(db, tenant)
        if status != "Active" and role != ADMIN:
            continue
        names = {c.campus_code: c.name for c in db.scalars(select(Campus).where(Campus.tenant_id == tenant)).all()}
        for campus in sorted(campuses_of(db, user.id, tenant)):
            result.append({"tenant_id": tenant, "institution": institution_name(db, tenant), "campus_id": campus,
                           "campus": names.get(campus, f"Campus {campus}"), "role": role, "source": source, "status": status})
    return result


# ---------------------------------------------------------------- helpers

def audit(db: Session, user, action: str, resource: str, details: str = ""):
    db.add(Audit(tenant_id=user.tenant_id, actor=user.email, action=action, resource=resource, details=details))


def commit(db: Session, message="Duplicate or conflicting record"):
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, message)


def institution_kind(db: Session, tenant_id: int) -> Optional[str]:
    row = db.get(Institution, tenant_id)
    return row.kind if row else None


def tenant_people(db: Session, tenant_id: int, campus_id: Optional[int] = None) -> list:
    """Home accounts plus active members of an institution."""
    rows = []
    st = select(User).where(User.tenant_id == tenant_id)
    if campus_id is not None:
        assigned = select(CampusAssignment.user_id).where(CampusAssignment.tenant_id == tenant_id, CampusAssignment.campus_code == campus_id)
        st = st.where((User.campus_id == campus_id) | User.id.in_(assigned))
    for u in db.scalars(st.order_by(User.id)).all():
        rows.append({"id": u.id, "name": u.name, "email": u.email, "role": u.role, "campus_id": u.campus_id, "is_active": u.is_active, "membership": False})
    mst = select(InstitutionMembership, User).join(User, User.id == InstitutionMembership.user_id).where(InstitutionMembership.tenant_id == tenant_id)
    for m, u in db.execute(mst.order_by(User.id)).all():
        if campus_id is not None and campus_id not in campuses_of(db, u.id, tenant_id):
            continue
        rows.append({"id": u.id, "name": u.name, "email": u.email, "role": m.role, "campus_id": m.campus_id, "is_active": m.is_active and u.is_active, "membership": True, "membership_id": m.id})
    return rows


def _deps():
    from .permissions import require_op
    return require_op


router = APIRouter(prefix="/api/v1", tags=["institutions"])
require_op = _deps()


# ---------------------------------------------------------------- switching

class SwitchIn(BaseModel):
    tenant_id: int = Field(gt=0, le=MAX_TENANT_ID)
    campus_id: Optional[int] = Field(default=None, gt=0)


@router.get("/session/scopes")
def scopes(user=Depends(require_op("session.switch")), db: Session = Depends(get_db)):
    return {"active": {"tenant_id": user.tenant_id, "campus_id": user.campus_id, "role": user.role}, "scopes": available_scopes(db, user)}


@router.post("/session/switch")
def switch(p: SwitchIn, user=Depends(require_op("session.switch")), db: Session = Depends(get_db)):
    from .security import create_token
    real = home_user(user)
    options = [s for s in available_scopes(db, real) if s["tenant_id"] == p.tenant_id]
    if p.campus_id is not None:
        options = [s for s in options if s["campus_id"] == p.campus_id]
    if not options:
        raise HTTPException(403, "You are not authorized for this institution or campus")
    target = options[0]
    scoped = real if (target["tenant_id"], target["campus_id"], target["role"]) == (real.tenant_id, real.campus_id, real.role) else ScopedUser(real, target["tenant_id"], target["campus_id"], target["role"])
    pref = db.get(ActiveScope, real.id)
    if scoped is real:
        if pref:
            db.delete(pref)
    else:
        pref = pref or ActiveScope(user_id=real.id, tenant_id=0, campus_id=0, role="")
        pref.tenant_id, pref.campus_id, pref.role = target["tenant_id"], target["campus_id"], target["role"]
        db.add(pref)
    # Record the switch in both the source and destination institution trails.
    audit(db, user, "SCOPE_SWITCH_OUT", f"tenant:{target['tenant_id']}", f"campus:{target['campus_id']}")
    db.add(Audit(tenant_id=target["tenant_id"], actor=real.email, action="SCOPE_SWITCH_IN", resource=f"user:{real.id}", details=f"role:{target['role']} campus:{target['campus_id']}"))
    db.commit()
    token = create_token(scoped)
    return {"access_token": token, "token_type": "bearer",
            "user": {"id": real.id, "name": real.name, "email": real.email, "role": target["role"], "tenant_id": target["tenant_id"], "campus_id": target["campus_id"]}}


# ---------------------------------------------------------------- memberships

class MembershipIn(BaseModel):
    email: str = Field(min_length=3, max_length=180)
    role: str
    campus_id: int = Field(gt=0)


class MembershipPatch(BaseModel):
    is_active: Optional[bool] = None
    role: Optional[str] = None
    campus_id: Optional[int] = Field(default=None, gt=0)


def _membership_out(db, m: InstitutionMembership):
    u = db.get(User, m.user_id)
    return {"id": m.id, "user_id": m.user_id, "name": u.name if u else "", "email": u.email if u else "", "role": m.role,
            "campus_id": m.campus_id, "is_active": m.is_active, "home_institution": institution_name(db, u.tenant_id) if u else ""}


@router.get("/admin/memberships")
def memberships(user=Depends(require_op("accounts.manage")), db: Session = Depends(get_db)):
    return [_membership_out(db, m) for m in db.scalars(select(InstitutionMembership).where(InstitutionMembership.tenant_id == user.tenant_id).order_by(InstitutionMembership.id)).all()]


@router.post("/admin/memberships", status_code=201)
def add_membership(p: MembershipIn, user=Depends(require_op("accounts.manage")), db: Session = Depends(get_db)):
    if p.role not in MEMBERSHIP_ROLES:
        raise HTTPException(422, "Role cannot be granted through membership")
    if not campus_exists(db, user.tenant_id, p.campus_id):
        raise HTTPException(422, "Campus not found")
    target = db.scalar(select(User).where(User.email == p.email.strip().lower(), User.is_active.is_(True)))
    # Same response for unknown and ineligible accounts.
    if not target or target.tenant_id == user.tenant_id:
        raise HTTPException(404, "No eligible account from another institution with this email")
    m = InstitutionMembership(user_id=target.id, tenant_id=user.tenant_id, role=p.role, campus_id=p.campus_id, is_active=True, created_by=user.id)
    db.add(m)
    audit(db, user, "MEMBERSHIP_GRANT", f"user:{target.id}", p.role)
    commit(db, "Account is already a member of this institution")
    return _membership_out(db, m)


@router.patch("/admin/memberships/{mid}")
def update_membership(mid: int, p: MembershipPatch, user=Depends(require_op("accounts.manage")), db: Session = Depends(get_db)):
    m = db.scalar(select(InstitutionMembership).where(InstitutionMembership.id == mid, InstitutionMembership.tenant_id == user.tenant_id))
    if not m:
        raise HTTPException(404, "Membership not found")
    if m.role == ADMIN:
        raise HTTPException(422, "Administrator memberships created by onboarding cannot be changed here")
    if p.role is not None:
        if p.role not in MEMBERSHIP_ROLES:
            raise HTTPException(422, "Role cannot be granted through membership")
        m.role = p.role
    if p.campus_id is not None:
        if not campus_exists(db, user.tenant_id, p.campus_id):
            raise HTTPException(422, "Campus not found")
        m.campus_id = p.campus_id
    if p.is_active is not None:
        m.is_active = p.is_active
    audit(db, user, "MEMBERSHIP_UPDATE", f"user:{m.user_id}", f"role={m.role} campus={m.campus_id} active={m.is_active}")
    db.commit()
    return _membership_out(db, m)


# ---------------------------------------------------------------- campus assignment

class AssignmentIn(BaseModel):
    user_id: int
    campus_code: int = Field(gt=0)


class PrimaryCampusIn(BaseModel):
    campus_id: int = Field(gt=0)


@router.get("/admin/campus-assignments")
def assignments(user=Depends(require_op("accounts.manage")), db: Session = Depends(get_db)):
    return [{"id": a.id, "user_id": a.user_id, "campus_code": a.campus_code} for a in db.scalars(select(CampusAssignment).where(CampusAssignment.tenant_id == user.tenant_id).order_by(CampusAssignment.user_id, CampusAssignment.campus_code)).all()]


@router.post("/admin/campus-assignments", status_code=201)
def assign_campus(p: AssignmentIn, user=Depends(require_op("accounts.manage")), db: Session = Depends(get_db)):
    role = tenant_role_of(db, p.user_id, user.tenant_id)
    if role is None or role == "Student":
        raise HTTPException(404, "Eligible account not found")
    if not campus_exists(db, user.tenant_id, p.campus_code):
        raise HTTPException(422, "Campus not found")
    if p.campus_code in campuses_of(db, p.user_id, user.tenant_id):
        raise HTTPException(409, "Account already has this campus")
    a = CampusAssignment(user_id=p.user_id, tenant_id=user.tenant_id, campus_code=p.campus_code)
    db.add(a)
    audit(db, user, "CAMPUS_ASSIGN", f"user:{p.user_id}", str(p.campus_code))
    commit(db, "Account already has this campus")
    return {"id": a.id, "user_id": a.user_id, "campus_code": a.campus_code}


@router.delete("/admin/campus-assignments/{aid}")
def unassign_campus(aid: int, user=Depends(require_op("accounts.manage")), db: Session = Depends(get_db)):
    a = db.scalar(select(CampusAssignment).where(CampusAssignment.id == aid, CampusAssignment.tenant_id == user.tenant_id))
    if not a:
        raise HTTPException(404, "Assignment not found")
    db.delete(a)
    audit(db, user, "CAMPUS_UNASSIGN", f"user:{a.user_id}", str(a.campus_code))
    db.commit()
    return {"ok": True}


@router.put("/admin/accounts/{account_id}/campus")
def primary_campus(account_id: int, p: PrimaryCampusIn, user=Depends(require_op("accounts.manage")), db: Session = Depends(get_db)):
    """Move a home account to another primary campus. Existing tokens carry the
    old campus and are rejected by current_user, forcing re-authentication."""
    row = db.scalar(select(User).where(User.id == account_id, User.tenant_id == user.tenant_id, User.role != ADMIN))
    if not row:
        raise HTTPException(404, "Account not found")
    if not campus_exists(db, user.tenant_id, p.campus_id):
        raise HTTPException(422, "Campus not found")
    if row.role == "Student":
        from .models import AcademicAllocation
        other = db.scalar(select(AcademicGroup.id).join(AcademicAllocation, AcademicAllocation.group_id == AcademicGroup.id).where(AcademicAllocation.user_id == row.id, AcademicGroup.campus_id != p.campus_id))
        if other:
            raise HTTPException(409, "Student is allocated to groups on the current campus; reallocate first")
    old = row.campus_id
    row.campus_id = p.campus_id
    dup = db.scalar(select(CampusAssignment).where(CampusAssignment.user_id == row.id, CampusAssignment.tenant_id == user.tenant_id, CampusAssignment.campus_code == p.campus_id))
    if dup:
        db.delete(dup)
    audit(db, user, "CAMPUS_PRIMARY", f"user:{row.id}", f"{old}->{p.campus_id}")
    db.commit()
    return {"id": row.id, "campus_id": row.campus_id}


# ---------------------------------------------------------------- campuses

class CampusRename(BaseModel):
    name: str = Field(min_length=1, max_length=180)


@router.put("/campuses/{code}")
def rename_campus(code: int, p: CampusRename, user=Depends(require_op("campuses.manage")), db: Session = Depends(get_db)):
    row = db.scalar(select(Campus).where(Campus.tenant_id == user.tenant_id, Campus.campus_code == code))
    if not row:
        raise HTTPException(404, "Campus not found")
    row.name = p.name.strip()
    audit(db, user, "CAMPUS_RENAME", f"campus:{code}", row.name)
    db.commit()
    return {"campus_code": row.campus_code, "name": row.name}


# ---------------------------------------------------------------- hierarchy

class NodeIn(BaseModel):
    campus_id: int = Field(gt=0)
    parent_id: Optional[int] = None
    level: str = Field(min_length=1, max_length=40)
    code: str = Field(min_length=1, max_length=80)
    name: str = Field(min_length=1, max_length=180)


class NodeRename(BaseModel):
    code: str = Field(min_length=1, max_length=80)
    name: str = Field(min_length=1, max_length=180)


class PlacementIn(BaseModel):
    node_id: Optional[int] = None


def _node_out(n: HierarchyNode):
    return {"id": n.id, "campus_id": n.campus_id, "parent_id": n.parent_id, "level": n.level, "code": n.code, "name": n.name}


def _campus_bound(user) -> Optional[int]:
    from .campus_policy import campus_scope
    return campus_scope(user)


@router.get("/hierarchy")
def hierarchy(user=Depends(require_op("hierarchy.read")), db: Session = Depends(get_db)):
    kind = institution_kind(db, user.tenant_id)
    st = select(HierarchyNode).where(HierarchyNode.tenant_id == user.tenant_id)
    bound = _campus_bound(user)
    if bound is not None:
        st = st.where(HierarchyNode.campus_id == bound)
    nodes = db.scalars(st.order_by(HierarchyNode.campus_id, HierarchyNode.parent_id, HierarchyNode.code)).all()
    pst = select(GroupPlacement).where(GroupPlacement.tenant_id == user.tenant_id)
    return {"kind": kind, "levels": HIERARCHY_LEVELS.get(kind, []), "all_levels": HIERARCHY_LEVELS,
            "nodes": [_node_out(n) for n in nodes],
            "placements": [{"group_id": x.group_id, "node_id": x.node_id} for x in db.scalars(pst).all()] if bound is None or user.role in {"Teacher", "Campus Admin"} else []}


@router.post("/hierarchy/nodes", status_code=201)
def add_node(p: NodeIn, user=Depends(require_op("hierarchy.manage")), db: Session = Depends(get_db)):
    kind = institution_kind(db, user.tenant_id)
    levels = HIERARCHY_LEVELS.get(kind)
    if not levels:
        raise HTTPException(409, "Configure the institution type before building its hierarchy")
    if p.level not in levels:
        raise HTTPException(422, f"{kind} hierarchy levels are: {', '.join(levels)}")
    if not campus_exists(db, user.tenant_id, p.campus_id):
        raise HTTPException(422, "Campus not found")
    if p.parent_id is None:
        if p.level != levels[0]:
            raise HTTPException(422, f"Top-level nodes must be {levels[0]}")
    else:
        parent = db.scalar(select(HierarchyNode).where(HierarchyNode.id == p.parent_id, HierarchyNode.tenant_id == user.tenant_id))
        if not parent:
            raise HTTPException(404, "Parent node not found")
        if parent.campus_id != p.campus_id:
            raise HTTPException(422, "Parent belongs to a different campus")
        if parent.level not in levels or levels.index(parent.level) + 1 >= len(levels) or levels[levels.index(parent.level) + 1] != p.level:
            raise HTTPException(422, f"A {parent.level} can only contain {levels[levels.index(parent.level) + 1] if parent.level in levels and levels.index(parent.level) + 1 < len(levels) else 'nothing'}")
    n = HierarchyNode(tenant_id=user.tenant_id, **p.model_dump())
    db.add(n)
    audit(db, user, "HIERARCHY_CREATE", f"{p.level}:{p.code}", p.name)
    commit(db, "Code already used at this level on this campus")
    return _node_out(n)


@router.put("/hierarchy/nodes/{nid}")
def rename_node(nid: int, p: NodeRename, user=Depends(require_op("hierarchy.manage")), db: Session = Depends(get_db)):
    n = db.scalar(select(HierarchyNode).where(HierarchyNode.id == nid, HierarchyNode.tenant_id == user.tenant_id))
    if not n:
        raise HTTPException(404, "Node not found")
    n.code, n.name = p.code, p.name
    audit(db, user, "HIERARCHY_UPDATE", f"node:{nid}", p.name)
    commit(db, "Code already used at this level on this campus")
    return _node_out(n)


@router.delete("/hierarchy/nodes/{nid}")
def delete_node(nid: int, user=Depends(require_op("hierarchy.manage")), db: Session = Depends(get_db)):
    n = db.scalar(select(HierarchyNode).where(HierarchyNode.id == nid, HierarchyNode.tenant_id == user.tenant_id))
    if not n:
        raise HTTPException(404, "Node not found")
    if db.scalar(select(HierarchyNode.id).where(HierarchyNode.parent_id == nid)) or db.scalar(select(GroupPlacement.group_id).where(GroupPlacement.node_id == nid)):
        raise HTTPException(409, "Remove child nodes and group placements first")
    db.delete(n)
    audit(db, user, "HIERARCHY_DELETE", f"node:{nid}", n.name)
    db.commit()
    return {"ok": True}


@router.put("/academic/groups/{gid}/placement")
def place_group(gid: int, p: PlacementIn, user=Depends(require_op("academic.groups.allocate")), db: Session = Depends(get_db)):
    g = db.scalar(select(AcademicGroup).where(AcademicGroup.id == gid, AcademicGroup.tenant_id == user.tenant_id))
    if not g:
        raise HTTPException(404, "Group not found")
    current = db.get(GroupPlacement, gid)
    if p.node_id is None:
        if current:
            db.delete(current)
        audit(db, user, "GROUP_UNPLACE", f"group:{gid}")
        db.commit()
        return {"group_id": gid, "node_id": None}
    n = db.scalar(select(HierarchyNode).where(HierarchyNode.id == p.node_id, HierarchyNode.tenant_id == user.tenant_id))
    levels = HIERARCHY_LEVELS.get(institution_kind(db, user.tenant_id), [])
    if not n:
        raise HTTPException(404, "Node not found")
    if not levels or n.level != levels[-1]:
        raise HTTPException(422, f"Groups can only be placed at {levels[-1] if levels else 'the lowest'} level")
    if n.campus_id != g.campus_id:
        raise HTTPException(422, "Node and group are on different campuses")
    if current:
        current.node_id = n.id
    else:
        db.add(GroupPlacement(group_id=gid, tenant_id=user.tenant_id, node_id=n.id))
    audit(db, user, "GROUP_PLACE", f"group:{gid}", f"node:{n.id}")
    db.commit()
    return {"group_id": gid, "node_id": n.id}


# ---------------------------------------------------------------- branding

HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
LOGO = re.compile(r"^data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$")
MAGIC = {"png": b"\x89PNG\r\n\x1a\n", "jpeg": b"\xff\xd8\xff", "webp": b"RIFF"}
MAX_LOGO_BYTES = 150_000


class BrandingIn(BaseModel):
    display_name: str = Field(default="", max_length=180)
    tagline: str = Field(default="", max_length=180)
    primary_color: str = Field(default="#3e63dd")
    accent_color: str = Field(default="#37b7d8")
    logo_data_url: str = Field(default="", max_length=220_000)


def _luminance(hex_color: str) -> float:
    def ch(v):
        v = v / 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (int(hex_color[i:i + 2], 16) for i in (1, 3, 5))
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def contrast(a: str, b: str) -> float:
    la, lb = sorted((_luminance(a), _luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def on_color(bg: str) -> str:
    return "#ffffff" if contrast(bg, "#ffffff") >= contrast(bg, "#111827") else "#111827"


def branding_out(db: Session, tenant_id: int):
    b = db.get(InstitutionBranding, tenant_id)
    primary = b.primary_color if b else "#3e63dd"
    accent = b.accent_color if b else "#37b7d8"
    return {"tenant_id": tenant_id, "display_name": (b.display_name if b else "") or institution_name(db, tenant_id),
            "tagline": b.tagline if b else "", "primary_color": primary, "accent_color": accent,
            "on_primary": on_color(primary), "on_accent": on_color(accent), "logo_data_url": b.logo_data_url if b else "", "configured": b is not None}


@router.get("/institutions/current/branding")
def get_branding(user=Depends(require_op("institutions.read")), db: Session = Depends(get_db)):
    return branding_out(db, user.tenant_id)


@router.put("/institutions/current/branding")
def put_branding(p: BrandingIn, user=Depends(require_op("institutions.branding")), db: Session = Depends(get_db)):
    for c in (p.primary_color, p.accent_color):
        if not HEX.match(c):
            raise HTTPException(422, "Colors must be #RRGGBB")
    if p.logo_data_url:
        m = LOGO.match(p.logo_data_url)
        if not m:
            raise HTTPException(422, "Logo must be a PNG, JPEG or WebP data URL")
        try:
            raw = base64.b64decode(m.group(2), validate=True)
        except (binascii.Error, ValueError):
            raise HTTPException(422, "Logo is not valid base64")
        if len(raw) > MAX_LOGO_BYTES:
            raise HTTPException(413, "Logo must be 150 KB or smaller")
        if not raw.startswith(MAGIC[m.group(1)]):
            raise HTTPException(422, "Logo content does not match its declared type")
    b = db.get(InstitutionBranding, user.tenant_id) or InstitutionBranding(tenant_id=user.tenant_id)
    b.display_name, b.tagline = p.display_name.strip(), p.tagline.strip()
    b.primary_color, b.accent_color = p.primary_color.lower(), p.accent_color.lower()
    b.logo_data_url = p.logo_data_url
    db.add(b)
    audit(db, user, "BRANDING_UPDATE", "institution", f"{b.primary_color}/{b.accent_color} logo={'yes' if b.logo_data_url else 'no'}")
    db.commit()
    return branding_out(db, user.tenant_id)


# ---------------------------------------------------------------- onboarding

class NewInstitutionIn(BaseModel):
    name: str = Field(min_length=1, max_length=180)
    kind: Literal["School", "College", "University"]
    academic_year: str = Field(min_length=1, max_length=20)
    address: str = Field(default="", max_length=250)
    campus_name: str = Field(default="Main campus", min_length=1, max_length=180)


def onboarding_steps(db: Session, tenant_id: int) -> list:
    inst = db.get(Institution, tenant_id)
    levels = HIERARCHY_LEVELS.get(inst.kind if inst else None, [])
    leaf = levels[-1] if levels else None
    staff_home = db.scalar(select(func.count(User.id)).where(User.tenant_id == tenant_id, User.role != ADMIN, User.is_active.is_(True))) or 0
    staff_members = db.scalar(select(func.count(InstitutionMembership.id)).where(InstitutionMembership.tenant_id == tenant_id, InstitutionMembership.is_active.is_(True), InstitutionMembership.role != ADMIN)) or 0
    groups = db.scalar(select(func.count(AcademicGroup.id)).where(AcademicGroup.tenant_id == tenant_id)) or 0
    return [
        {"key": "profile", "label": "Institution profile, type and academic year", "required": True, "done": bool(inst and inst.name and inst.kind and inst.academic_year)},
        {"key": "campuses", "label": "At least one campus", "required": True, "done": bool(db.scalar(select(Campus.id).where(Campus.tenant_id == tenant_id).limit(1)))},
        {"key": "hierarchy", "label": f"Hierarchy down to {leaf or 'the lowest level'}", "required": True, "done": bool(leaf and db.scalar(select(HierarchyNode.id).where(HierarchyNode.tenant_id == tenant_id, HierarchyNode.level == leaf).limit(1)))},
        {"key": "people", "label": "At least one staff, student or member account", "required": True, "done": (staff_home + staff_members) > 0},
        {"key": "groups", "label": "Academic groups created", "required": False, "done": groups > 0},
        {"key": "branding", "label": "Branding configured", "required": False, "done": db.get(InstitutionBranding, tenant_id) is not None},
    ]


@router.get("/institutions/current/onboarding")
def onboarding(user=Depends(require_op("institutions.configure")), db: Session = Depends(get_db)):
    return {"tenant_id": user.tenant_id, "status": onboarding_status(db, user.tenant_id), "steps": onboarding_steps(db, user.tenant_id)}


@router.post("/institutions/current/onboarding/complete")
def complete_onboarding(user=Depends(require_op("institutions.configure")), db: Session = Depends(get_db)):
    row = db.get(InstitutionOnboarding, user.tenant_id)
    if row is None or row.status == "Active":
        raise HTTPException(409, "Institution is already active")
    missing = [s["label"] for s in onboarding_steps(db, user.tenant_id) if s["required"] and not s["done"]]
    if missing:
        raise HTTPException(409, "Complete required steps: " + "; ".join(missing))
    row.status, row.completed_at = "Active", utcnow()
    audit(db, user, "ONBOARDING_COMPLETE", f"tenant:{user.tenant_id}")
    db.commit()
    return {"tenant_id": user.tenant_id, "status": row.status}


@router.post("/institutions", status_code=201)
def create_institution(p: NewInstitutionIn, user=Depends(require_op("institutions.onboard")), db: Session = Depends(get_db)):
    real = home_user(user)
    for _ in range(5):
        top = max(db.scalar(select(func.max(Institution.id))) or 0, db.scalar(select(func.max(User.tenant_id))) or 0,
                  db.scalar(select(func.max(Campus.tenant_id))) or 0, db.scalar(select(func.max(InstitutionMembership.tenant_id))) or 0)
        tenant = top + 1
        if tenant > MAX_TENANT_ID:
            raise HTTPException(507, "Institution identifier space exhausted")
        db.add(Institution(id=tenant, name=p.name.strip(), kind=p.kind, academic_year=p.academic_year.strip(), address=p.address.strip()))
        db.add(InstitutionOnboarding(tenant_id=tenant, status="Onboarding", created_by=real.id))
        db.add(Campus(tenant_id=tenant, campus_code=LEGACY_CAMPUS, name=p.campus_name.strip()))
        db.add(InstitutionMembership(user_id=real.id, tenant_id=tenant, role=ADMIN, campus_id=LEGACY_CAMPUS, is_active=True, created_by=real.id))
        db.add(Audit(tenant_id=user.tenant_id, actor=real.email, action="INSTITUTION_CREATE", resource=f"tenant:{tenant}", details=p.name))
        db.add(Audit(tenant_id=tenant, actor=real.email, action="INSTITUTION_ONBOARD_START", resource=f"tenant:{tenant}", details=p.name))
        try:
            db.commit()
            return {"tenant_id": tenant, "name": p.name, "kind": p.kind, "status": "Onboarding"}
        except IntegrityError:
            db.rollback()
    raise HTTPException(409, "Could not allocate institution identifier; retry")
