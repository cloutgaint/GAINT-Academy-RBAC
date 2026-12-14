"""Tenant/campus-scoped transport and safety operations."""
from datetime import datetime,timezone,timedelta
from math import radians,sin,cos,asin,sqrt
from typing import Literal
from fastapi import APIRouter,Depends,HTTPException,Response
from pydantic import BaseModel,Field
from sqlalchemy import select,String,UniqueConstraint
from sqlalchemy.orm import Mapped,mapped_column
from .database import Base,get_db
from .models import User,ParentStudentLink,StudentLocation,SosEvent,Audit
from .security import current_user
from .permissions import ensure, require_op

router=APIRouter(prefix="/api/v1/transport")
def now():return datetime.now(timezone.utc).replace(tzinfo=None)
class Vehicle(Base):
    __tablename__="transport_vehicles"
    __table_args__=(UniqueConstraint("tenant_id","registration"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    campus_id:Mapped[int]
    registration:Mapped[str]=mapped_column(String(40))
    driver:Mapped[str]=mapped_column(String(120))
    capacity:Mapped[int]
    route:Mapped[str]=mapped_column(String(180))
class Allocation(Base):
    __tablename__="transport_allocations"
    __table_args__=(UniqueConstraint("tenant_id","student_id"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    student_id:Mapped[int]
    vehicle_id:Mapped[int]
class Position(Base):
    __tablename__="transport_positions"
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    vehicle_id:Mapped[int]=mapped_column(index=True)
    latitude:Mapped[float]
    longitude:Mapped[float]
    accuracy:Mapped[float]
    recorded_at:Mapped[datetime]=mapped_column(default=now)
class Fence(Base):
    __tablename__="transport_fences"
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    campus_id:Mapped[int]
    name:Mapped[str]=mapped_column(String(120))
    latitude:Mapped[float]
    longitude:Mapped[float]
    radius:Mapped[int]
class Crossing(Base):
    __tablename__="transport_crossings"
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    vehicle_id:Mapped[int]
    fence_id:Mapped[int]
    state:Mapped[str]=mapped_column(String(12))
    recorded_at:Mapped[datetime]=mapped_column(default=now)
class VehicleIn(BaseModel):
    registration:str=Field(min_length=1,max_length=40)
    driver:str=Field(min_length=1,max_length=120)
    capacity:int=Field(ge=1,le=200)
    route:str=Field(min_length=1,max_length=180)
class Point(BaseModel):
    latitude:float=Field(ge=-90,le=90)
    longitude:float=Field(ge=-180,le=180)
    accuracy:float=Field(default=0,ge=0,le=10000)
class FenceIn(Point):
    name:str=Field(min_length=1,max_length=120)
    radius:int=Field(ge=20,le=10000)
class Assign(BaseModel):
    student_id:int
    vehicle_id:int
def manage(db,u):
    if u.role not in ("Institution Admin","Campus Admin"):raise HTTPException(403,"Transport management required")
    ensure(db,u,("Transport","update"))
def vehicles(db,u):
    q=select(Vehicle).where(Vehicle.tenant_id==u.tenant_id)
    if u.role=="Campus Admin":q=q.where(Vehicle.campus_id==u.campus_id)
    elif u.role in ("Student","Parent / Guardian"):
        ids=[u.id] if u.role=="Student" else select(ParentStudentLink.student_user_id).where(ParentStudentLink.tenant_id==u.tenant_id,ParentStudentLink.parent_user_id==u.id)
        q=q.where(Vehicle.id.in_(select(Allocation.vehicle_id).where(Allocation.tenant_id==u.tenant_id,Allocation.student_id.in_(ids))))
    elif u.role!="Institution Admin":raise HTTPException(403,"Transport access denied")
    ensure(db,u,("Transport","view"))
    return q
def vehicle(db,u,id):
    v=db.scalar(vehicles(db,u).where(Vehicle.id==id))
    if not v:raise HTTPException(404,"Vehicle not found")
    return v
def audit(db,u,action,id):
    db.add(Audit(tenant_id=u.tenant_id,actor=u.email,action=action,resource=str(id),details="Transport safety"))
def data(v):return {k:getattr(v,k) for k in ("id","registration","driver","capacity","route")}
@router.get("/vehicles")
def listing(u=Depends(require_op("transport.read")),db=Depends(get_db)):
    return [data(v) for v in db.scalars(vehicles(db,u))]
@router.post("/vehicles",status_code=201)
def create(p:VehicleIn,u=Depends(require_op("transport.manage")),db=Depends(get_db)):
    manage(db,u)
    v=Vehicle(tenant_id=u.tenant_id,campus_id=u.campus_id,**p.model_dump());db.add(v)
    from sqlalchemy.exc import IntegrityError
    try:db.flush();audit(db,u,"TRANSPORT_CREATE",v.id);db.commit()
    except IntegrityError:db.rollback();raise HTTPException(409,"Registration already exists")
    return data(v)
@router.put("/allocation")
def assign(p:Assign,u=Depends(require_op("transport.manage")),db=Depends(get_db)):
    manage(db,u);v=vehicle(db,u,p.vehicle_id)
    v=db.scalar(select(Vehicle).where(Vehicle.id==v.id).with_for_update())
    s=db.get(User,p.student_id)
    if not s or not s.is_active or s.role!="Student" or s.tenant_id!=u.tenant_id or s.campus_id!=v.campus_id:raise HTTPException(404,"Student not found")
    a=db.scalar(select(Allocation).where(Allocation.tenant_id==u.tenant_id,Allocation.student_id==s.id))
    if a and a.vehicle_id==v.id:return {"assigned":True}
    from sqlalchemy import func
    if db.scalar(select(func.count()).select_from(Allocation).where(Allocation.vehicle_id==v.id,Allocation.tenant_id==u.tenant_id))>=v.capacity:raise HTTPException(409,"Vehicle full")
    if a:a.vehicle_id=v.id
    else:db.add(Allocation(tenant_id=u.tenant_id,student_id=s.id,vehicle_id=v.id))
    audit(db,u,"TRANSPORT_ASSIGN",v.id);db.commit();return {"assigned":True}
@router.post("/fences",status_code=201)
def fence(p:FenceIn,u=Depends(require_op("transport.manage")),db=Depends(get_db)):
    manage(db,u);f=Fence(tenant_id=u.tenant_id,campus_id=u.campus_id,**p.model_dump(exclude={"accuracy"}));db.add(f);db.commit();return {"id":f.id}
def distance(a,b,c,d):
    x=radians(c-a);y=radians(d-b)
    return 12742000*asin(sqrt(min(1,sin(x/2)**2+cos(radians(a))*cos(radians(c))*sin(y/2)**2)))
@router.get("/vehicles/{id}/tracking-policy")
def vehicle_tracking_policy(id:int,response:Response,u=Depends(require_op("transport.manage")),db=Depends(get_db)):
    manage(db,u)
    v=vehicle(db,u,id)
    response.headers["Cache-Control"]="no-store"
    return {"operator_id":u.id,"tenant_id":u.tenant_id,"campus_id":v.campus_id,
            "vehicle_id":v.id,"max_session_seconds":14400,"min_interval_seconds":30,"contexts":["TRANSPORT"]}

@router.post("/vehicles/{id}/position",status_code=201)
def position(id:int,p:Point,u=Depends(require_op("transport.manage")),db=Depends(get_db)):
    manage(db,u);v=vehicle(db,u,id)
    db.scalar(select(Vehicle).where(Vehicle.id==id).with_for_update())
    row=Position(tenant_id=u.tenant_id,vehicle_id=id,**p.model_dump());db.add(row)
    for f in db.scalars(select(Fence).where(Fence.tenant_id==u.tenant_id,Fence.campus_id==v.campus_id)):
        dist=distance(p.latitude,p.longitude,f.latitude,f.longitude)
        if abs(dist-f.radius)<=p.accuracy:continue
        state="INSIDE" if dist<f.radius else "OUTSIDE"
        last=db.scalar(select(Crossing).where(Crossing.tenant_id==u.tenant_id,Crossing.vehicle_id==id,Crossing.fence_id==f.id).order_by(Crossing.id.desc()).limit(1))
        if not last or last.state!=state:
            db.add(Crossing(tenant_id=u.tenant_id,vehicle_id=id,fence_id=f.id,state=state))
            if last:
                students=list(db.scalars(select(Allocation.student_id).where(Allocation.tenant_id==u.tenant_id,Allocation.vehicle_id==id)))
                safety_alert(db,u.tenant_id,u.id,"Transport boundary update",f"Vehicle {v.registration}: {state.lower()} {f.name}.",students+guardians(db,u.tenant_id,students))
    db.commit();return {"id":row.id}
@router.get("/vehicles/{id}/history")
def history(id:int,u=Depends(require_op("transport.read")),db=Depends(get_db)):
    vehicle(db,u,id)
    rows=db.scalars(select(Position).where(Position.tenant_id==u.tenant_id,Position.vehicle_id==id,Position.recorded_at>=now()-timedelta(days=7)).order_by(Position.id.desc()).limit(200))
    return [{"latitude":r.latitude,"longitude":r.longitude,"accuracy":r.accuracy,"recorded_at":r.recorded_at.isoformat()+"Z","stale":r.recorded_at<now()-timedelta(minutes=5)} for r in rows]
@router.get("/vehicles/{id}/crossings")
def crossings(id:int,u=Depends(require_op("transport.manage")),db=Depends(get_db)):
    manage(db,u);vehicle(db,u,id)
    return [{"fence_id":r.fence_id,"state":r.state,"recorded_at":r.recorded_at} for r in db.scalars(select(Crossing).where(Crossing.tenant_id==u.tenant_id,Crossing.vehicle_id==id).order_by(Crossing.id.desc()).limit(200))]
@router.get("/sos")
def sos(u=Depends(require_op("transport.manage")),db=Depends(get_db)):
    manage(db,u)
    q=select(SosEvent).join(User,User.id==SosEvent.student_user_id).where(SosEvent.tenant_id==u.tenant_id,User.tenant_id==u.tenant_id)
    if u.role=="Campus Admin":q=q.where(User.campus_id==u.campus_id)
    return [{"id":r.id,"student_id":r.student_user_id,"status":r.status,"message":r.message,"latitude":r.latitude,"longitude":r.longitude} for r in db.scalars(q.order_by(SosEvent.id.desc()).limit(200))]
class SosState(BaseModel):
    status:Literal["ACKNOWLEDGED","RESOLVED"]
@router.put("/sos/{id}")
def resolve(id:int,p:SosState,u=Depends(require_op("transport.manage")),db=Depends(get_db)):
    manage(db,u)
    q=select(SosEvent).join(User,User.id==SosEvent.student_user_id).where(SosEvent.id==id,SosEvent.tenant_id==u.tenant_id,User.tenant_id==u.tenant_id)
    if u.role=="Campus Admin":q=q.where(User.campus_id==u.campus_id)
    r=db.scalar(q.with_for_update())
    if not r:raise HTTPException(404,"SOS not found")
    if (r.status,p.status) not in {("OPEN","ACKNOWLEDGED"),("ACKNOWLEDGED","RESOLVED")}:raise HTTPException(409,"Invalid transition")
    r.status=p.status;audit(db,u,"SOS_"+p.status,id);db.commit();return {"status":r.status}


class Driver(Base):
    __tablename__="transport_drivers"
    __table_args__=(UniqueConstraint("tenant_id","licence"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    campus_id:Mapped[int]
    name:Mapped[str]=mapped_column(String(120))
    licence:Mapped[str]=mapped_column(String(80))
class Stop(Base):
    __tablename__="transport_stops"
    __table_args__=(UniqueConstraint("vehicle_id","sequence"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    vehicle_id:Mapped[int]
    sequence:Mapped[int]
    name:Mapped[str]=mapped_column(String(120))
    latitude:Mapped[float]
    longitude:Mapped[float]
class DriverIn(BaseModel):
    name:str=Field(min_length=1,max_length=120)
    licence:str=Field(min_length=1,max_length=80)
class StopIn(Point):
    name:str=Field(min_length=1,max_length=120)
    sequence:int=Field(ge=1,le=200)
@router.post("/drivers",status_code=201)
def add_driver(p:DriverIn,u=Depends(require_op("transport.manage")),db=Depends(get_db)):
    manage(db,u)
    r=Driver(tenant_id=u.tenant_id,campus_id=u.campus_id,**p.model_dump());db.add(r)
    from sqlalchemy.exc import IntegrityError
    try:db.commit()
    except IntegrityError:db.rollback();raise HTTPException(409,"Licence already registered")
    return {"id":r.id}
@router.get("/drivers")
def list_drivers(u=Depends(require_op("transport.manage")),db=Depends(get_db)):
    manage(db,u)
    q=select(Driver).where(Driver.tenant_id==u.tenant_id)
    if u.role=="Campus Admin":q=q.where(Driver.campus_id==u.campus_id)
    return [{"id":r.id,"name":r.name,"licence":r.licence} for r in db.scalars(q)]
@router.put("/vehicles/{id}/driver/{driver_id}")
def set_driver(id:int,driver_id:int,u=Depends(require_op("transport.manage")),db=Depends(get_db)):
    manage(db,u);v=vehicle(db,u,id)
    r=db.scalar(select(Driver).where(Driver.id==driver_id,Driver.tenant_id==u.tenant_id,Driver.campus_id==v.campus_id))
    if not r:raise HTTPException(404,"Driver not found")
    v.driver=r.name;audit(db,u,"TRANSPORT_DRIVER_ASSIGN",id);db.commit();return data(v)
@router.post("/vehicles/{id}/stops",status_code=201)
def add_stop(id:int,p:StopIn,u=Depends(require_op("transport.manage")),db=Depends(get_db)):
    manage(db,u);vehicle(db,u,id)
    r=Stop(tenant_id=u.tenant_id,vehicle_id=id,**p.model_dump(exclude={"accuracy"}));db.add(r)
    from sqlalchemy.exc import IntegrityError
    try:db.commit()
    except IntegrityError:db.rollback();raise HTTPException(409,"Stop sequence already exists")
    return {"id":r.id}
@router.get("/vehicles/{id}/stops")
def stops(id:int,u=Depends(require_op("transport.read")),db=Depends(get_db)):
    vehicle(db,u,id)
    points=list(db.scalars(select(Position).where(Position.tenant_id==u.tenant_id,Position.vehicle_id==id).order_by(Position.id.desc()).limit(2)))
    speed=None
    if len(points)==2:
        a,b=points;seconds=(a.recorded_at-b.recorded_at).total_seconds()
        if 0<seconds<=300 and a.recorded_at>=now()-timedelta(minutes=5):
            measured=distance(a.latitude,a.longitude,b.latitude,b.longitude)/seconds
            if 1<=measured<=35:speed=measured
    result=[]
    for r in db.scalars(select(Stop).where(Stop.tenant_id==u.tenant_id,Stop.vehicle_id==id).order_by(Stop.sequence).limit(20)):
        eta=road_eta(points[0].latitude,points[0].longitude,r.latitude,r.longitude) if points and points[0].recorded_at>=now()-timedelta(minutes=5) else None
        result.append({"id":r.id,"name":r.name,"sequence":r.sequence,"latitude":r.latitude,"longitude":r.longitude,"estimated_minutes":eta,"eta_source":"road" if eta is not None else None})
    return result
@router.get("/students/{id}/history")
def student_history(id:int,u=Depends(require_op("transport.history")),db=Depends(get_db)):
    if u.role=="Student":
        ensure(db,u,("My Safety","view"))
        if id!=u.id:raise HTTPException(404,"Student not found")
    elif u.role=="Parent / Guardian":
        ensure(db,u,("Live Location","view"))
        if not db.scalar(select(ParentStudentLink).where(ParentStudentLink.tenant_id==u.tenant_id,ParentStudentLink.parent_user_id==u.id,ParentStudentLink.student_user_id==id)):raise HTTPException(404,"Student not found")
    else:manage(db,u)
    student=db.get(User,id)
    if not student or not student.is_active or student.role!="Student" or student.tenant_id!=u.tenant_id or (u.role=="Campus Admin" and student.campus_id!=u.campus_id):raise HTTPException(404,"Student not found")
    rows=db.scalars(select(StudentLocation).where(StudentLocation.tenant_id==u.tenant_id,StudentLocation.student_user_id==id,StudentLocation.recorded_at>=now()-timedelta(days=7)).order_by(StudentLocation.id.desc()).limit(200))
    result=[{"latitude":r.latitude,"longitude":r.longitude,"recorded_at":r.recorded_at,"accuracy":r.accuracy} for r in rows]
    audit(db,u,"STUDENT_HISTORY_VIEW",id);db.commit();return result

def safety_alert(db,tenant,sender,title,body,ids):
    from .communication import Message,Delivery,Preference
    targets=list(db.scalars(select(User).where(User.tenant_id==tenant,User.is_active.is_(True),User.id.in_(ids))))
    if not targets:return
    m=Message(tenant_id=tenant,sender_id=sender,title=title,body=body,due=now());db.add(m);db.flush()
    for u in targets:
        db.add(Delivery(tenant_id=tenant,message_id=m.id,user_id=u.id,channel="app"))
        pref=db.scalar(select(Preference).where(Preference.tenant_id==tenant,Preference.user_id==u.id))
        if pref and pref.push:db.add(Delivery(tenant_id=tenant,message_id=m.id,user_id=u.id,channel="push"))
def guardians(db,tenant,students):
    return list(db.scalars(select(ParentStudentLink.parent_user_id).where(ParentStudentLink.tenant_id==tenant,ParentStudentLink.student_user_id.in_(students))))
def sos_alert(db,u):
    ids=list(db.scalars(select(User.id).where(User.tenant_id==u.tenant_id,User.is_active.is_(True),User.role.in_(["Institution Admin","Campus Admin"]),User.campus_id==u.campus_id)))
    safety_alert(db,u.tenant_id,u.id,"SOS assistance requested","Open the authorized safety workspace to review the incident.",ids+guardians(db,u.tenant_id,[u.id]))

class TrackingConsent(Base):
    __tablename__="transport_tracking_consent"
    __table_args__=(UniqueConstraint("tenant_id","student_id","actor_id"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]
    student_id:Mapped[int]
    actor_id:Mapped[int]
    expires_at:Mapped[datetime]
class ConsentIn(BaseModel):
    enabled:bool
@router.put("/students/{id}/consent")
def consent(id:int,p:ConsentIn,u=Depends(require_op("transport.consent")),db=Depends(get_db)):
    if u.role=="Student" and id==u.id:ensure(db,u,("My Safety","view"))
    elif u.role=="Parent / Guardian" and u.id in guardians(db,u.tenant_id,[id]):ensure(db,u,("Live Location","view"))
    else:raise HTTPException(403,"Consent owner required")
    student=db.get(User,id)
    if not student or student.tenant_id!=u.tenant_id or student.role!="Student" or not student.is_active:raise HTTPException(404,"Student not found")
    r=db.scalar(select(TrackingConsent).where(TrackingConsent.tenant_id==u.tenant_id,TrackingConsent.student_id==id,TrackingConsent.actor_id==u.id))
    if not r:r=TrackingConsent(tenant_id=u.tenant_id,student_id=id,actor_id=u.id,expires_at=now());db.add(r)
    r.expires_at=now()+timedelta(hours=8) if p.enabled else now()
    audit(db,u,"TRACKING_CONSENT_GRANT" if p.enabled else "TRACKING_CONSENT_REVOKE",id);db.commit()
    return {"enabled":p.enabled}
def require_tracking_consent(db,u):
    grants={row.actor_id:row.expires_at for row in db.scalars(select(TrackingConsent).where(TrackingConsent.tenant_id==u.tenant_id,TrackingConsent.student_id==u.id,TrackingConsent.expires_at>now()))}
    ids=set(grants)
    linked=set(guardians(db,u.tenant_id,[u.id]))
    if u.id not in ids or (linked and not linked.intersection(ids)):raise HTTPException(403,"Active student and linked guardian consent required")
    return min(grants[u.id], max(grants[actor] for actor in linked.intersection(ids))) if linked else grants[u.id]
class Escalation(Base):
    __tablename__="transport_sos_escalation"
    sos_id:Mapped[int]=mapped_column(primary_key=True)
    escalated_at:Mapped[datetime]=mapped_column(default=now)
def escalate(db):
    q=select(SosEvent).outerjoin(Escalation,Escalation.sos_id==SosEvent.id).where(SosEvent.status=="OPEN",SosEvent.created_at<=now()-timedelta(minutes=5),Escalation.sos_id.is_(None)).limit(100)
    for e in db.scalars(q):
        locked=db.scalar(select(SosEvent).where(SosEvent.id==e.id,SosEvent.status=="OPEN").with_for_update(skip_locked=True))
        if not locked or db.get(Escalation,e.id):continue
        ids=list(db.scalars(select(User.id).where(User.tenant_id==e.tenant_id,User.role=="Institution Admin",User.is_active.is_(True))))
        if not ids:continue
        safety_alert(db,e.tenant_id,e.student_user_id,"Unacknowledged SOS","An SOS has been open for at least five minutes. Review the safety workspace.",ids)
        db.add(Escalation(sos_id=e.id))

def road_eta(a,b,c,d):
    """Use only an explicitly configured private HTTPS OSRM-compatible service."""
    import os,json,urllib.request,urllib.parse
    origin=os.getenv("TRANSPORT_ROUTING_URL","").rstrip("/")
    if not origin:return None
    url=urllib.parse.urlsplit(origin)
    if url.scheme!="https" or not url.hostname or url.username or url.password or url.query or url.fragment:return None
    try:
        with urllib.request.urlopen(origin+f"/route/v1/driving/{b},{a};{d},{c}?overview=false",timeout=2) as response:
            result=json.loads(response.read(65536))
        seconds=float(result["routes"][0]["duration"])
        return round(seconds/60,1) if 0<=seconds<=86400 else None
    except (OSError,ValueError,KeyError,IndexError,TypeError):return None
