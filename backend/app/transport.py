"""Tenant/campus-scoped transport and safety operations."""
from datetime import datetime,timezone,timedelta
from math import radians,sin,cos,asin,sqrt
from typing import Literal
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,Field
from sqlalchemy import select,String,UniqueConstraint
from sqlalchemy.orm import Mapped,mapped_column
from .database import Base,get_db
from .models import User,ParentStudentLink,StudentLocation,SosEvent,Audit
from .security import current_user
from .permissions import ensure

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
def listing(u=Depends(current_user),db=Depends(get_db)):
    return [data(v) for v in db.scalars(vehicles(db,u))]
@router.post("/vehicles",status_code=201)
def create(p:VehicleIn,u=Depends(current_user),db=Depends(get_db)):
    manage(db,u)
    v=Vehicle(tenant_id=u.tenant_id,campus_id=u.campus_id,**p.model_dump());db.add(v)
    from sqlalchemy.exc import IntegrityError
    try:db.flush();audit(db,u,"TRANSPORT_CREATE",v.id);db.commit()
    except IntegrityError:db.rollback();raise HTTPException(409,"Registration already exists")
    return data(v)
@router.put("/allocation")
def assign(p:Assign,u=Depends(current_user),db=Depends(get_db)):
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
def fence(p:FenceIn,u=Depends(current_user),db=Depends(get_db)):
    manage(db,u);f=Fence(tenant_id=u.tenant_id,campus_id=u.campus_id,**p.model_dump(exclude={"accuracy"}));db.add(f);db.commit();return {"id":f.id}
def distance(a,b,c,d):
    x=radians(c-a);y=radians(d-b)
    return 12742000*asin(sqrt(min(1,sin(x/2)**2+cos(radians(a))*cos(radians(c))*sin(y/2)**2)))
@router.post("/vehicles/{id}/position",status_code=201)
def position(id:int,p:Point,u=Depends(current_user),db=Depends(get_db)):
    manage(db,u);v=vehicle(db,u,id)
    db.scalar(select(Vehicle).where(Vehicle.id==id).with_for_update())
    row=Position(tenant_id=u.tenant_id,vehicle_id=id,**p.model_dump());db.add(row)
    for f in db.scalars(select(Fence).where(Fence.tenant_id==u.tenant_id,Fence.campus_id==v.campus_id)):
        dist=distance(p.latitude,p.longitude,f.latitude,f.longitude)
        if abs(dist-f.radius)<=p.accuracy:continue
        state="INSIDE" if dist<f.radius else "OUTSIDE"
        last=db.scalar(select(Crossing).where(Crossing.tenant_id==u.tenant_id,Crossing.vehicle_id==id,Crossing.fence_id==f.id).order_by(Crossing.id.desc()).limit(1))
        if not last or last.state!=state:db.add(Crossing(tenant_id=u.tenant_id,vehicle_id=id,fence_id=f.id,state=state))
    db.commit();return {"id":row.id}
@router.get("/vehicles/{id}/history")
def history(id:int,u=Depends(current_user),db=Depends(get_db)):
    vehicle(db,u,id)
    rows=db.scalars(select(Position).where(Position.tenant_id==u.tenant_id,Position.vehicle_id==id,Position.recorded_at>=now()-timedelta(days=7)).order_by(Position.id.desc()).limit(200))
    return [{"latitude":r.latitude,"longitude":r.longitude,"accuracy":r.accuracy,"recorded_at":r.recorded_at.isoformat()+"Z","stale":r.recorded_at<now()-timedelta(minutes=5)} for r in rows]
@router.get("/vehicles/{id}/crossings")
def crossings(id:int,u=Depends(current_user),db=Depends(get_db)):
    manage(db,u);vehicle(db,u,id)
    return [{"fence_id":r.fence_id,"state":r.state,"recorded_at":r.recorded_at} for r in db.scalars(select(Crossing).where(Crossing.tenant_id==u.tenant_id,Crossing.vehicle_id==id).order_by(Crossing.id.desc()).limit(200))]
@router.get("/sos")
def sos(u=Depends(current_user),db=Depends(get_db)):
    manage(db,u)
    q=select(SosEvent).join(User,User.id==SosEvent.student_user_id).where(SosEvent.tenant_id==u.tenant_id,User.tenant_id==u.tenant_id)
    if u.role=="Campus Admin":q=q.where(User.campus_id==u.campus_id)
    return [{"id":r.id,"student_id":r.student_user_id,"status":r.status,"message":r.message,"latitude":r.latitude,"longitude":r.longitude} for r in db.scalars(q.order_by(SosEvent.id.desc()).limit(200))]
class SosState(BaseModel):
    status:Literal["ACKNOWLEDGED","RESOLVED"]
@router.put("/sos/{id}")
def resolve(id:int,p:SosState,u=Depends(current_user),db=Depends(get_db)):
    manage(db,u)
    q=select(SosEvent).join(User,User.id==SosEvent.student_user_id).where(SosEvent.id==id,SosEvent.tenant_id==u.tenant_id,User.tenant_id==u.tenant_id)
    if u.role=="Campus Admin":q=q.where(User.campus_id==u.campus_id)
    r=db.scalar(q.with_for_update())
    if not r:raise HTTPException(404,"SOS not found")
    if (r.status,p.status) not in {("OPEN","ACKNOWLEDGED"),("ACKNOWLEDGED","RESOLVED")}:raise HTTPException(409,"Invalid transition")
    r.status=p.status;audit(db,u,"SOS_"+p.status,id);db.commit();return {"status":r.status}
