from typing import Optional
from fastapi import FastAPI, Depends, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, desc, text, func
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, engine, SessionLocal, get_db
from .models import User, Record, ParentStudentLink, StudentLocation, SosEvent, Audit, RecordScope
from .schemas import RecordIn, LocationUpdate, SosIn, AIChatRequest
from .security import current_user, require_roles
from .permissions import require_op, allowed, visible_menu, effective_page_permissions
from .permissions import router as permissions_router
from .tenancy import router as tenancy_router, tenant_people
from . import tenancy_models  # noqa: F401  (registers Phase 06-07 tables before create_all)
from . import account_erasure  # noqa: F401  (registers account_erasure_cases before create_all)
from .rbac import ROLE_MENUS, dashboard_for, module_access_for, can
from .seed import seed, DEMO_ACCOUNTS, DEMO_TENANTS
from .institutions import router as institution_router
from .record_scope import scoped_records
from .account_admin import router as account_router
from .finance import router as finance_router
from .gateway import router as gateway_router
from .operations import router as operations_router
from .notices import router as notices_router
from .auth import router as auth_router
from .role_workflows import router as role_workflows_router

from .hr import router as hr_router, dashboard_data as hr_dashboard_data

from .compliance import router as compliance_router, dashboard_data as auditor_dashboard_data
from .communication import router as communication_router
from .transport import router as transport_router, sos_alert, require_tracking_consent
from .identity_documents import router as identity_documents_router
from .community import router as community_router
if settings.AUTO_CREATE_SCHEMA:
    Base.metadata.create_all(bind=engine)
if settings.demo_seed_enabled:
    with SessionLocal() as db:
        seed(db)

app = FastAPI(
    title="GAINT Academy API",
    version="2.0.0",
    description="GAINT Academy role-based education, campus and safety platform",
    docs_url="/docs" if settings.API_DOCS_ENABLED else None,
    redoc_url="/redoc" if settings.API_DOCS_ENABLED else None,
    openapi_url="/openapi.json" if settings.API_DOCS_ENABLED else None,
)

app.include_router(institution_router)
app.include_router(account_router)
app.include_router(finance_router)
app.include_router(hr_router)
app.include_router(compliance_router)
app.include_router(gateway_router)
app.include_router(operations_router)
app.include_router(notices_router)
app.include_router(communication_router)
app.include_router(transport_router)
app.include_router(identity_documents_router)
app.include_router(auth_router)
from .account_erasure import router as account_erasure_router
app.include_router(account_erasure_router)
app.include_router(role_workflows_router)
app.include_router(community_router)
app.include_router(tenancy_router)
app.include_router(permissions_router)
from .academic import router as academic_router
app.include_router(academic_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[x.strip() for x in settings.CORS_ORIGINS.split(",") if x.strip()],
    allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def audit(db: Session, user: User, action: str, resource: str, details: str = ""):
    db.add(Audit(
        tenant_id=user.tenant_id,
        actor=user.email,
        action=action,
        resource=resource,
        details=details,
    ))

@app.get("/")
def root():
    return {
        "service":"GAINT Academy API",
        "version":"2.0.0",
        "status":"running",
        "docs":"/docs" if settings.API_DOCS_ENABLED else None,
        "health":"/health",
    }

@app.get("/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError:
        raise HTTPException(503, "Database unavailable")
    return {"status":"ok","service":"GAINT Academy API"}

@app.get("/api/v1/demo-accounts")
def demo_accounts():
    if not settings.demo_seed_enabled:
        raise HTTPException(404, "Not found")
    return {
        "accounts":[
            {
                "email": email,
                "name": name,
                "role": role,
                "tenant_id": tenant_id,
                "tenant": next(t[1] for t in DEMO_TENANTS if t[0] == tenant_id),
            }
            for email, name, role, tenant_id in DEMO_ACCOUNTS
        ],
    }

@app.get("/api/v1/navigation")
def navigation(user: User = Depends(require_op("session.read")), db: Session = Depends(get_db)):
    return {"role":user.role,"items":visible_menu(db,user)}

@app.get("/api/v1/module-access/{page:path}")
def module_access(page: str, user: User = Depends(require_op("session.read")), db: Session = Depends(get_db)):
    result = module_access_for(user.role, page, effective_page_permissions(db, user, page) if page != "Dashboard" else None)
    if not result["can_view"]:
        raise HTTPException(403, "This module is not available for your role")
    return result

@app.get("/api/v1/dashboard")
def dashboard(user: User = Depends(require_op("session.read")), db:Session=Depends(get_db)):
    pages=[p for p in visible_menu(db,user) if p!="Dashboard"]
    if user.role=="Auditor":
        return auditor_dashboard_data(db,user,pages)
    if user.role=="HR":
        return hr_dashboard_data(db,user,pages)
    st=scoped_records(user).where(Record.module.in_(pages)).subquery()
    counts=db.execute(select(st.c.module,func.count()).group_by(st.c.module)).all()
    return {"type":dashboard_for(user.role)["type"],"title":dashboard_for(user.role)["title"],"cards":[{"label":p,"value":n,"hint":"Accessible records"} for p,n in counts],"quick_actions":pages,"subtitle":"Live accessible records"}

@app.get("/api/v1/users")
def users(
    user: User = Depends(require_op("users.read")),
    db: Session = Depends(get_db),
):
    # Home accounts plus institution members; campus-bound roles see their active campus only.
    from .campus_policy import campus_scope
    return tenant_people(db, user.tenant_id, campus_scope(user))

@app.get("/api/v1/records")
def records(
    module: Optional[str]=None,
    q: Optional[str]=None,
    offset:int=Query(0,ge=0),limit:int=Query(50,ge=1,le=100),
    user: User=Depends(require_op("records.access")),
    db: Session=Depends(get_db),
):
    st = scoped_records(user)
    if module:
        if not allowed(db, user, module, "view"):
            raise HTTPException(403, "This module is not available for your role")
        st=st.where(Record.module==module)
    else:
        raise HTTPException(400, "module is required")
    if q:
        st=st.where(Record.name.ilike(f"%{q}%"))
    rows=db.scalars(st.order_by(Record.id.desc()).offset(offset).limit(limit)).all()
    return [
        {"id":r.id,"module":r.module,"name":r.name,"code":r.code,"category":r.category,
         "status":r.status,"notes":r.notes,"created_at":r.created_at}
        for r in rows
    ]

@app.post("/api/v1/records")
def create_record(
    payload: RecordIn,
    user: User=Depends(require_op("records.access")),
    db: Session=Depends(get_db),
):
    if not allowed(db, user, payload.module, "create"):
        raise HTTPException(403, "You do not have permission to create records in this module")
    r=Record(
        tenant_id=user.tenant_id,campus_id=user.campus_id,
        **payload.model_dump()
    )
    db.add(r)
    db.flush()
    db.add(RecordScope(record_id=r.id,owner_id=user.id,tenant_id=user.tenant_id))
    audit(db,user,"CREATE",payload.module,payload.name)
    db.commit(); db.refresh(r)
    return {"id":r.id,**payload.model_dump()}

@app.put("/api/v1/records/{rid}")
def update_record(
    rid:int,payload:RecordIn,
    user:User=Depends(require_op("records.access")),
    db:Session=Depends(get_db),
):
    if not allowed(db, user, payload.module, "update"):
        raise HTTPException(403, "You do not have permission to update records in this module")
    r=db.scalar(scoped_records(user).where(Record.id==rid))
    if not r or r.tenant_id!=user.tenant_id:
        raise HTTPException(404,"Record not found")
    if user.role=="Campus Admin" and r.campus_id!=user.campus_id:
        raise HTTPException(403,"Outside campus scope")
    if r.module != payload.module:
        raise HTTPException(400, "Record module cannot be changed")
    for k,v in payload.model_dump().items():
        setattr(r,k,v)
    audit(db,user,"UPDATE",f"{payload.module}:{rid}",payload.name)
    db.commit()
    return {"ok":True}

@app.delete("/api/v1/records/{rid}")
def delete_record(
    rid:int,
    user:User=Depends(require_op("records.access")),
    db:Session=Depends(get_db),
):
    r=db.scalar(scoped_records(user).where(Record.id==rid))
    if not r or r.tenant_id!=user.tenant_id:
        raise HTTPException(404,"Record not found")
    if not allowed(db, user, r.module, "delete"):
        raise HTTPException(403, "You do not have permission to delete records in this module")
    if user.role=="Campus Admin" and r.campus_id!=user.campus_id:
        raise HTTPException(403,"Outside campus scope")
    audit(db,user,"DELETE",f"{r.module}:{r.id}",r.name)
    scope=db.get(RecordScope,r.id)
    if scope:db.delete(scope);db.flush()
    db.delete(r); db.commit()
    return {"ok":True}

@app.get("/api/v1/parents/children")
def parent_children(
    user:User=Depends(require_op("safety.children")),
    db:Session=Depends(get_db),
):
    links=db.scalars(select(ParentStudentLink).where(
        ParentStudentLink.parent_user_id==user.id,
        ParentStudentLink.tenant_id==user.tenant_id,
    )).all()
    result=[]
    for link in links:
        student=db.get(User,link.student_user_id)
        if student and student.tenant_id==user.tenant_id and student.role=="Student":
            result.append({
                "id":student.id,"name":student.name,"email":student.email,
                "relationship":link.relationship,
            })
    return result

def _latest_location(db:Session, student_id:int, tenant_id:int):
    return db.scalar(
        select(StudentLocation)
        .where(
            StudentLocation.student_user_id==student_id,
            StudentLocation.tenant_id==tenant_id,
        )
        .order_by(desc(StudentLocation.recorded_at),desc(StudentLocation.id))
        .limit(1)
    )

@app.get("/api/v1/location/tracking-policy")
def tracking_policy(response:Response, user:User=Depends(require_op("safety.location.share")), db:Session=Depends(get_db)):
    from .models import utcnow
    expires = require_tracking_consent(db,user)
    response.headers["Cache-Control"]="no-store"
    return {"student_id":user.id,"tenant_id":user.tenant_id,"campus_id":user.campus_id,
            "max_session_seconds":max(0,min(3600,int((expires-utcnow()).total_seconds()))),
            "min_interval_seconds":30,"contexts":["TRANSPORT","SCHOOL_HOURS","FIELD_TRIP"]}


@app.post("/api/v1/location/update")
def update_location(
    payload:LocationUpdate,
    user:User=Depends(require_op("safety.location.share")),
    db:Session=Depends(get_db),
):
    require_tracking_consent(db,user)
    allowed_contexts={"TRANSPORT","SCHOOL_HOURS","FIELD_TRIP"}
    if payload.tracking_context not in allowed_contexts:
        raise HTTPException(400,"Tracking context is not allowed")
    row=StudentLocation(
        student_user_id=user.id,
        tenant_id=user.tenant_id,
        campus_id=user.campus_id,
        **payload.model_dump(),
    )
    db.add(row)
    audit(db,user,"LOCATION_UPDATE","student_location",payload.tracking_context)
    db.commit(); db.refresh(row)
    return {
        "id":row.id,"recorded_at":row.recorded_at,"status":row.status,
        "tracking_context":row.tracking_context
    }

@app.get("/api/v1/location/me")
def my_location(
    user:User=Depends(require_op("safety.location.share")),
    db:Session=Depends(get_db),
):
    row=_latest_location(db,user.id,user.tenant_id)
    if not row:
        return {"available":False}
    return {
        "available":True,"student_id":user.id,"name":user.name,
        "latitude":row.latitude,"longitude":row.longitude,"accuracy":row.accuracy,
        "source":row.source,"tracking_context":row.tracking_context,"status":row.status,
        "recorded_at":row.recorded_at,
    }

@app.get("/api/v1/parents/children/{student_id}/location")
def parent_child_location(
    student_id:int,
    user:User=Depends(require_op("safety.child.track")),
    db:Session=Depends(get_db),
):
    link=db.scalar(select(ParentStudentLink).where(
        ParentStudentLink.parent_user_id==user.id,
        ParentStudentLink.student_user_id==student_id,
        ParentStudentLink.tenant_id==user.tenant_id,
    ))
    if not link:
        raise HTTPException(403,"This student is not linked to your account")
    student=db.get(User,student_id)
    if not student or student.tenant_id!=user.tenant_id or student.role!="Student":
        raise HTTPException(403,"This student is not linked to your account")
    row=_latest_location(db,student_id,user.tenant_id)
    audit(db,user,"LOCATION_VIEW",f"student:{student_id}","parent_link_verified")
    db.commit()
    if not row:
        return {"available":False,"student_id":student_id,"name":student.name if student else "Student"}
    return {
        "available":True,"student_id":student_id,"name":student.name if student else "Student",
        "latitude":row.latitude,"longitude":row.longitude,"accuracy":row.accuracy,
        "source":row.source,"tracking_context":row.tracking_context,"status":row.status,
        "recorded_at":row.recorded_at
    }

@app.get("/api/v1/admin/live-locations")
def live_locations(
    user:User=Depends(require_op("safety.monitor")),
    db:Session=Depends(get_db),
):
    students=db.scalars(select(User).where(
        User.tenant_id==user.tenant_id,
        User.role=="Student",
    )).all()
    result=[]
    for student in students:
        if user.role=="Campus Admin" and student.campus_id!=user.campus_id:
            continue
        row=_latest_location(db,student.id,user.tenant_id)
        if row:
            result.append({
                "student_id":student.id,"name":student.name,
                "latitude":row.latitude,"longitude":row.longitude,
                "status":row.status,"tracking_context":row.tracking_context,
                "recorded_at":row.recorded_at,
            })
    audit(db,user,"LOCATION_MONITOR_VIEW","live_locations",f"count={len(result)}")
    db.commit()
    return result

@app.post("/api/v1/sos")
def create_sos(
    payload:SosIn,
    user:User=Depends(require_op("safety.sos")),
    db:Session=Depends(get_db),
):
    event=SosEvent(
        student_user_id=user.id,tenant_id=user.tenant_id,
        latitude=payload.latitude,longitude=payload.longitude,
        message=payload.message,status="OPEN",
    )
    db.add(event)
    db.add(StudentLocation(
        student_user_id=user.id,tenant_id=user.tenant_id,campus_id=user.campus_id,
        latitude=payload.latitude,longitude=payload.longitude,accuracy=0,
        source="SOS",tracking_context="SOS",status="EMERGENCY",
    ))
    sos_alert(db,user)
    audit(db,user,"SOS_CREATE","sos",payload.message)
    db.commit(); db.refresh(event)
    return {"id":event.id,"status":event.status}

@app.get("/api/v1/audit")
def audits(
    user:User=Depends(require_op("audit.read")),
    db:Session=Depends(get_db),
):
    rows=db.scalars(
        select(Audit)
        .where(Audit.tenant_id==user.tenant_id)
        .order_by(Audit.id.desc()).limit(200)
    ).all()
    return [
        {"id":a.id,"actor":a.actor,"action":a.action,"resource":a.resource,
         "details":a.details,"created_at":a.created_at}
        for a in rows
    ]

@app.post("/api/v1/module-actions/{action}")
def module_action(
    action: str,
    payload: dict,
    user: User = Depends(require_op("module.action")),
    db: Session = Depends(get_db),
):
    page = str(payload.get("page", "")).strip()
    if not page:
        raise HTTPException(400, "page is required")
    allowed_actions = {
        "approve",
        "pay",
        "message",
        "create_grievance",
        "request_leave",
        "export",
        "manage_users",
    }
    if action not in allowed_actions:
        raise HTTPException(400, "Unsupported module action")
    if not allowed(db, user, page, action):
        raise HTTPException(403, "You do not have permission for this action")
    raise HTTPException(501,"This workflow is not implemented yet")
    return {
        "ok": True,
        "page": page,
        "action": action,
        "message": f"{action.replace('_', ' ').title()} action accepted.",
    }

@app.post("/api/v1/ai/chat")
def ai_chat(payload:AIChatRequest,user:User=Depends(require_op("ai.chat"))):
    return {
        "answer":"AI provider adapter is ready. Connect the approved production model/provider and filter retrieved institutional context by role and tenant.",
        "question":payload.message,
        "requires_provider":True,
        "role":user.role,
        "tenant_id":user.tenant_id,
    }
