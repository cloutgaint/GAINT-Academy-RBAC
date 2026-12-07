from datetime import datetime, timezone
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import String, Text, DateTime, UniqueConstraint, select
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base,get_db
from .models import User,Audit,AcademicAllocation,ParentStudentLink,PushSubscription
from .permissions import require_op,ensure
from .rbac import ROLE_MENUS

def now():return datetime.now(timezone.utc).replace(tzinfo=None)
class Message(Base):
    __tablename__="communication_messages"
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    sender_id:Mapped[int]
    title:Mapped[str]=mapped_column(String(180))
    body:Mapped[str]=mapped_column(Text)
    due:Mapped[datetime]=mapped_column(DateTime,index=True)
class Delivery(Base):
    __tablename__="communication_deliveries"
    __table_args__=(UniqueConstraint("message_id","user_id","channel"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    message_id:Mapped[int]=mapped_column(index=True)
    user_id:Mapped[int]=mapped_column(index=True)
    channel:Mapped[str]=mapped_column(String(12))
    status:Mapped[str]=mapped_column(String(20),default="Pending")
    read:Mapped[bool]=mapped_column(default=False)
class DeliveryRetry(Base):
    __tablename__="communication_delivery_retries"
    delivery_id:Mapped[int]=mapped_column(primary_key=True)
    attempts:Mapped[int]=mapped_column(default=0)
    next_attempt:Mapped[datetime]=mapped_column(DateTime,index=True)
class Preference(Base):
    __tablename__="communication_preferences"
    __table_args__=(UniqueConstraint("tenant_id","user_id"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]
    user_id:Mapped[int]
    email:Mapped[bool]=mapped_column(default=False)
    sms:Mapped[bool]=mapped_column(default=False)
    push:Mapped[bool]=mapped_column(default=False)
router=APIRouter(prefix="/api/v1/communication")
read=require_op("communication.read")
send=require_op("communication.send")
def recipients(db,u):
    q=select(User).where(User.tenant_id==u.tenant_id,User.is_active.is_(True),User.id!=u.id)
    if u.role!="Institution Admin":
        roles={"Teacher":["Student","Parent / Guardian","Institution Admin"],"Parent / Guardian":["Teacher","Institution Admin"]}.get(u.role,[])
        from sqlalchemy import or_,and_
        A=AcademicAllocation
        L=ParentStudentLink
        if u.role=="Teacher":
            groups=select(A.group_id).where(A.tenant_id==u.tenant_id,A.user_id==u.id)
            students=select(A.user_id).where(A.tenant_id==u.tenant_id,A.group_id.in_(groups))
            parents=select(L.parent_user_id).where(L.tenant_id==u.tenant_id,L.student_user_id.in_(students))
            permitted=or_(User.role=="Institution Admin",and_(User.role=="Student",User.id.in_(students)),and_(User.role=="Parent / Guardian",User.id.in_(parents)))
        else:
            children=select(L.student_user_id).where(L.tenant_id==u.tenant_id,L.parent_user_id==u.id)
            groups=select(A.group_id).where(A.tenant_id==u.tenant_id,A.user_id.in_(children))
            teachers=select(A.user_id).where(A.tenant_id==u.tenant_id,A.group_id.in_(groups))
            permitted=or_(User.role=="Institution Admin",and_(User.role=="Teacher",User.id.in_(teachers)))
        q=q.where(User.campus_id==u.campus_id,User.role.in_(roles),permitted)
    return q
@router.get("/recipients")
def directory(u=Depends(send),db=Depends(get_db)):
    return [{"id":x.id,"name":x.name,"role":x.role} for x in db.scalars(recipients(db,u).order_by(User.name).limit(500))]
class Compose(BaseModel):
    title:str=Field(min_length=1,max_length=180)
    body:str=Field(min_length=1,max_length=4000)
    recipient_ids:list[int]=Field(default_factory=list,max_length=500)
    roles:list[str]=Field(default_factory=list,max_length=8)
    scheduled_at:datetime|None=None
    channels:list[Literal["email","sms","push"]]=Field(default_factory=list,max_length=3)
@router.post("/messages",status_code=201)
def compose(p:Compose,u=Depends(send),db=Depends(get_db)):
    if p.roles and (u.role!="Institution Admin" or any(r not in ROLE_MENUS for r in p.roles)):raise HTTPException(403,"Role announcements require administrator")
    if not p.roles and not p.recipient_ids:raise HTTPException(422,"Recipients required")
    from sqlalchemy import or_
    targets=list(db.scalars(recipients(db,u).where(or_(User.id.in_(p.recipient_ids),User.role.in_(p.roles))).limit(5001)))
    if not targets or len(targets)>5000 or not set(p.recipient_ids)<=set(x.id for x in targets):raise HTTPException(422,"Invalid recipient selection or audience too large")
    due=p.scheduled_at or now()
    if p.scheduled_at:
        if due.tzinfo is None:raise HTTPException(422,"Schedule requires timezone")
        due=due.astimezone(timezone.utc).replace(tzinfo=None)
    m=Message(tenant_id=u.tenant_id,sender_id=u.id,title=p.title,body=p.body,due=due);db.add(m);db.flush()
    for x in targets:
        db.add(Delivery(tenant_id=u.tenant_id,message_id=m.id,user_id=x.id,channel="app",status="Pending"))
        pref=db.scalar(select(Preference).where(Preference.tenant_id==u.tenant_id,Preference.user_id==x.id))
        for channel in set(p.channels):
            if pref and getattr(pref,channel):db.add(Delivery(tenant_id=u.tenant_id,message_id=m.id,user_id=x.id,channel=channel,status="Pending"))
    db.add(Audit(tenant_id=u.tenant_id,actor=u.email,action="COMMUNICATION_CREATE",resource=f"message:{m.id}",details=f"Recipients: {len(targets)}"))
    db.commit();return {"id":m.id,"recipients":len(targets)}
@router.get("/inbox")
def inbox(u=Depends(read),db=Depends(get_db)):
    q=select(Message,Delivery).join(Delivery,Delivery.message_id==Message.id).where(Message.tenant_id==u.tenant_id,Delivery.tenant_id==u.tenant_id,Delivery.user_id==u.id,Delivery.channel=="app",Message.due<=now()).order_by(Message.id.desc()).limit(200)
    return [{"id":m.id,"title":m.title,"body":m.body,"sender_id":m.sender_id,"read":d.read,"scheduled_at":m.due.isoformat()+"Z"} for m,d in db.execute(q)]
@router.put("/inbox/{id}/read")
def mark(id:int,u=Depends(read),db=Depends(get_db)):
    d=db.scalar(select(Delivery).join(Message,Message.id==Delivery.message_id).where(Delivery.tenant_id==u.tenant_id,Message.tenant_id==u.tenant_id,Delivery.user_id==u.id,Delivery.message_id==id,Delivery.channel=="app",Message.due<=now()))
    if not d:raise HTTPException(404,"Message not found")
    d.read=True;db.commit();return {"read":True}
@router.get("/sent")
def sent(u=Depends(send),db=Depends(get_db)):
    ms=db.scalars(select(Message).where(Message.tenant_id==u.tenant_id,Message.sender_id==u.id).order_by(Message.id.desc()).limit(100))
    return [{"id":m.id,"title":m.title,"scheduled_at":m.due.isoformat()+"Z","delivery":[{"channel":d.channel,"status":d.status} for d in db.scalars(select(Delivery).where(Delivery.tenant_id==u.tenant_id,Delivery.message_id==m.id))]} for m in ms]
class Pref(BaseModel):
    email:bool=False
    sms:bool=False
    push:bool=False
@router.get("/preferences")
def preferences(u=Depends(read),db=Depends(get_db)):
    p=db.scalar(select(Preference).where(Preference.tenant_id==u.tenant_id,Preference.user_id==u.id))
    return {k:getattr(p,k,False) for k in ("email","sms","push")}
@router.put("/preferences")
def set_preferences(p:Pref,u=Depends(read),db=Depends(get_db)):
    x=db.scalar(select(Preference).where(Preference.tenant_id==u.tenant_id,Preference.user_id==u.id))
    if not x:x=Preference(tenant_id=u.tenant_id,user_id=u.id);db.add(x)
    for k,v in p.model_dump().items():setattr(x,k,v)
    db.commit();return p

class DeviceRegistration(BaseModel):
    token:str=Field(min_length=20,max_length=255)
    platform:str=Field(default="android", pattern="^(android|ios)$")

@router.post("/device")
def register_device(p:DeviceRegistration,u=Depends(read),db=Depends(get_db)):
    from sqlalchemy import update
    db.execute(update(PushSubscription).where(PushSubscription.device_token==p.token).values(active=False))
    row=db.scalar(select(PushSubscription).where(PushSubscription.tenant_id==u.tenant_id,PushSubscription.user_id==u.id,PushSubscription.device_token==p.token))
    if row:row.active=True;row.platform=p.platform
    else:db.add(PushSubscription(tenant_id=u.tenant_id,user_id=u.id,device_token=p.token,platform=p.platform,active=True))
    db.commit()
    return {"registered":True}

@router.post("/device/revoke")
def revoke_device(p:DeviceRegistration,u=Depends(read),db=Depends(get_db)):
    from sqlalchemy import update
    db.execute(update(PushSubscription).where(PushSubscription.tenant_id==u.tenant_id,PushSubscription.user_id==u.id,PushSubscription.device_token==p.token).values(active=False))
    db.commit()
    return {"registered":False}


class ReceiptEvent(BaseModel):
    delivery_id:int
    status:Literal["Delivered","Undeliverable"]
    event_id:str=Field(min_length=1,max_length=180)

class ReceiptLog(Base):
    __tablename__="communication_receipt_events"
    __table_args__=(UniqueConstraint("channel","event_id"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    channel:Mapped[str]=mapped_column(String(12))
    event_id:Mapped[str]=mapped_column(String(180))
    delivery_id:Mapped[int]

from fastapi import Request, Header
@router.post("/callbacks/{channel}")
async def receipt(channel:Literal["sms","email"],request:Request,x_signature:str=Header(default=""),x_timestamp:str=Header(default=""),db=Depends(get_db)):
    import os,hmac,hashlib,time
    secret=os.getenv("COMM_"+channel.upper()+"_CALLBACK_SECRET")
    if not secret:raise HTTPException(503,"Callback not configured")
    try:
        if abs(time.time()-int(x_timestamp))>300:raise ValueError()
    except ValueError:raise HTTPException(401,"Invalid timestamp")
    raw=await request.body()
    if len(raw)>16384:raise HTTPException(413,"Payload too large")
    expected=hmac.new(secret.encode(),x_timestamp.encode()+b"."+raw,hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected,x_signature):raise HTTPException(401,"Invalid signature")
    try:p=ReceiptEvent.model_validate_json(raw)
    except ValueError:raise HTTPException(422,"Invalid receipt")
    d=db.scalar(select(Delivery).where(Delivery.id==p.delivery_id,Delivery.channel==channel).with_for_update())
    if not d:raise HTTPException(404,"Unknown delivery")
    previous=db.scalar(select(ReceiptLog).where(ReceiptLog.channel==channel,ReceiptLog.event_id==p.event_id))
    if previous:
        if previous.delivery_id!=d.id:raise HTTPException(409,"Event reference conflict")
        return {"accepted":True}
    if d.status not in {"Sent","Delivered","Undeliverable"}:raise HTTPException(409,"Delivery not submitted")
    if d.status!="Delivered":d.status=p.status
    db.add(ReceiptLog(channel=channel,event_id=p.event_id,delivery_id=d.id))
    from sqlalchemy.exc import IntegrityError
    try:db.commit()
    except IntegrityError:
        db.rollback();raise HTTPException(409,"Duplicate event")
    return {"accepted":True}
