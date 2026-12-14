"""Scoped catalogue workflows shared by the web and Capacitor clients."""
import hashlib
import io
import json
import os
import re
import subprocess
import tempfile
from datetime import date, datetime, timezone
from typing import Literal
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, ForeignKey, Index, LargeBinary, String, Text, UniqueConstraint, and_, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, Session, mapped_column

from .database import Base, get_db
from .models import AcademicAllocation, AcademicGroup, Audit, ParentStudentLink, StudentProfile, User, utcnow
from .permissions import allowed, ensure, require_op
from .role_workflows import ProfileIn

PAGES = {"LINK":"K-Links", "WEBINAR":"Webinars", "VIDEO":"Campus Tube", "GALLERY":"Photo Gallery", "SURVEY":"Feedback Surveys", "ACTIVITY":"Extra Curricular", "FORUM":"Discussion Forum", "QUESTION_BANK":"Question Banks", "NEWS":"Campus News", "CIRCULAR":"E-Circulars", "MAILING_GROUP":"Mailing Groups"}
Kind = Literal["LINK","WEBINAR","VIDEO","GALLERY","SURVEY","ACTIVITY","FORUM","QUESTION_BANK","NEWS","CIRCULAR","MAILING_GROUP"]
PUBLISHERS = {"Institution Admin", "Teacher", "Campus Admin"}
router = APIRouter(prefix="/api/v1/community", tags=["catalogue workflows"])

class CommunityItem(Base):
    __tablename__="community_items"
    __table_args__=(Index("ix_community_items_scope","tenant_id","campus_id","kind","status"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    campus_id:Mapped[int]=mapped_column(index=True)
    kind:Mapped[str]=mapped_column(String(24),index=True)
    created_by:Mapped[int]=mapped_column(ForeignKey("users.id"),index=True)
    group_id:Mapped[int|None]=mapped_column(ForeignKey("academic_groups.id"),nullable=True,index=True)
    title:Mapped[str]=mapped_column(String(180))
    details:Mapped[str]=mapped_column(Text,default="")
    status:Mapped[str]=mapped_column(String(12),default="Draft")
    starts_at:Mapped[str]=mapped_column(String(40),default="")
    ends_at:Mapped[str]=mapped_column(String(40),default="")
    data_json:Mapped[str]=mapped_column(Text,default="{}")
    capacity:Mapped[int|None]=mapped_column(nullable=True)
    enrolled:Mapped[int]=mapped_column(default=0)
    version:Mapped[int]=mapped_column(default=1)
    created_at:Mapped[datetime]=mapped_column(DateTime,default=utcnow)

class CommunityParticipation(Base):
    __tablename__="community_participations"
    __table_args__=(UniqueConstraint("item_id","user_id",name="uq_community_participant"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    item_id:Mapped[int]=mapped_column(ForeignKey("community_items.id"),index=True)
    user_id:Mapped[int]=mapped_column(ForeignKey("users.id"),index=True)
    status:Mapped[str]=mapped_column(String(16),default="Active")
    data_json:Mapped[str]=mapped_column(Text,default="{}")
    updated_at:Mapped[datetime]=mapped_column(DateTime,default=utcnow)

class CommunityPost(Base):
    __tablename__="community_posts"
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    item_id:Mapped[int]=mapped_column(ForeignKey("community_items.id"),index=True)
    user_id:Mapped[int]=mapped_column(ForeignKey("users.id"))
    parent_id:Mapped[int|None]=mapped_column(ForeignKey("community_posts.id"),nullable=True)
    body:Mapped[str]=mapped_column(Text)
    removed:Mapped[bool]=mapped_column(default=False)
    created_at:Mapped[datetime]=mapped_column(DateTime,default=utcnow)

class CommunityAsset(Base):
    __tablename__="community_assets"
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    item_id:Mapped[int]=mapped_column(ForeignKey("community_items.id"),index=True)
    filename:Mapped[str]=mapped_column(String(180))
    mime:Mapped[str]=mapped_column(String(80))
    content:Mapped[bytes]=mapped_column(LargeBinary)
    digest:Mapped[str]=mapped_column(String(64))

class BirthdayGreeting(Base):
    __tablename__="birthday_greetings"
    __table_args__=(UniqueConstraint("tenant_id","sender_id","recipient_id","day",name="uq_birthday_greeting"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    sender_id:Mapped[int]=mapped_column(ForeignKey("users.id"))
    recipient_id:Mapped[int]=mapped_column(ForeignKey("users.id"))
    day:Mapped[str]=mapped_column(String(10))
    message_id:Mapped[int]=mapped_column(ForeignKey("communication_messages.id"))

class ItemIn(BaseModel):
    kind:Kind
    title:str=Field(min_length=1,max_length=180)
    details:str=Field(default="",max_length=5000)
    group_id:int|None=Field(default=None,gt=0)
    starts_at:datetime|None=None
    ends_at:datetime|None=None
    capacity:int|None=Field(default=None,ge=1,le=100000)
    data:dict=Field(default_factory=dict)

class EditIn(ItemIn):
    version:int=Field(ge=1)

class StateIn(BaseModel):
    status:Literal["Published","Archived"]
    version:int=Field(ge=1)

class AnswerIn(BaseModel):
    answers:list[str]=Field(default_factory=list,max_length=50)
    withdraw:bool=False

class PostIn(BaseModel):
    body:str=Field(min_length=1,max_length=4000)
    parent_id:int|None=Field(default=None,gt=0)

class GreetingIn(BaseModel):
    recipient_ids:list[int]=Field(min_length=1,max_length=500)
    body:str=Field(default="Wishing you a happy birthday!",min_length=1,max_length=2000)
    channels:list[Literal["email","sms","push"]]=Field(default_factory=list,max_length=3)


def audit(db,u,action,row):
    db.add(Audit(tenant_id=u.tenant_id,actor=u.email,action=action,resource=f"community:{row.id}",details=row.kind))

def commit(db):
    try:db.commit()
    except IntegrityError:
        db.rollback();raise HTTPException(409,"Concurrent or duplicate operation; refresh before retrying")

def groups_for(u):
    ids=[u.id]
    if u.role=="Parent / Guardian":ids=select(ParentStudentLink.student_user_id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.tenant_id==u.tenant_id,ParentStudentLink.parent_user_id==u.id,User.tenant_id==u.tenant_id,User.is_active.is_(True))
    return select(AcademicAllocation.group_id).where(AcademicAllocation.tenant_id==u.tenant_id,AcademicAllocation.user_id.in_(ids))

def scoped(db,u):
    q=select(CommunityItem).where(CommunityItem.tenant_id==u.tenant_id)
    if u.role!="Institution Admin":q=q.where(CommunityItem.campus_id==u.campus_id)
    if u.role in {"Teacher","Student","Parent / Guardian"}:
        q=q.where(or_(CommunityItem.group_id.in_(groups_for(u)),CommunityItem.group_id.is_(None)))
    elif u.role not in {"Institution Admin","Campus Admin"}:q=q.where(CommunityItem.group_id.is_(None))
    if u.role not in {"Institution Admin","Campus Admin"}:q=q.where(or_(CommunityItem.created_by==u.id,CommunityItem.status=="Published"))
    return q

def item(db,u,id):
    row=db.scalar(scoped(db,u).where(CommunityItem.id==id))
    if not row:raise HTTPException(404,"Catalogue item not found")
    ensure(db,u,(PAGES[row.kind],"view"))
    if row.kind=="MAILING_GROUP" and row.created_by!=u.id and u.role!="Institution Admin":raise HTTPException(404,"Mailing group not found")
    return row

def author(db,u,row):
    ensure(db,u,(PAGES[row.kind],"update"),(PAGES[row.kind],"submit") if row.kind=="FORUM" else (PAGES[row.kind],"update"))
    if row.created_by!=u.id and u.role not in {"Institution Admin","Campus Admin"}:raise HTTPException(403,"Only the author or scoped administrator can modify this item")

def public_url(value):
    if not isinstance(value,str) or len(value)>2000:raise HTTPException(422,"Enter a valid HTTPS resource URL")
    try:
        parsed=urlsplit(value);port=parsed.port
        import ipaddress
        host=(parsed.hostname or "").rstrip(".").lower()
        if parsed.scheme!="https" or not host or parsed.username or parsed.password or port not in {None,443} or host.lower() in {"localhost","localhost.localdomain"} or host.lower().endswith((".local",".localhost")) or "." not in host:raise ValueError()
        try:address=ipaddress.ip_address(host)
        except ValueError:address=None
        if address is not None and not address.is_global:raise ValueError()
        if address is None and re.fullmatch(r"[0-9.:]+",host):raise ValueError()
        return value
    except (ValueError,TypeError):raise HTTPException(422,"Use a public HTTPS URL without credentials or a custom port")

def normalized(db,u,p):
    if not p.title.strip():raise HTTPException(422,"Title cannot be blank")
    if len(json.dumps(p.data))>32000:raise HTTPException(422,"Catalogue metadata is too large")
    if p.group_id:
        g=db.scalar(select(AcademicGroup).where(AcademicGroup.id==p.group_id,AcademicGroup.tenant_id==u.tenant_id))
        if not g or (u.role!="Institution Admin" and g.campus_id!=u.campus_id):raise HTTPException(404,"Academic group not found")
        if u.role in {"Teacher","Student","Parent / Guardian"} and not db.scalar(select(AcademicGroup.id).where(AcademicGroup.id==g.id,AcademicGroup.id.in_(groups_for(u)))):raise HTTPException(403,"Academic group is not allocated or linked")
        campus=g.campus_id
    else:
        if u.role in {"Teacher","Student","Parent / Guardian"} and p.kind!="MAILING_GROUP":raise HTTPException(422,"Select an allocated or linked academic group")
        campus=u.campus_id
    if p.kind=="MAILING_GROUP" and u.role not in {"Institution Admin","Teacher"}:raise HTTPException(403,"Mailing group management denied")
    data={}
    if p.kind in {"LINK","WEBINAR"}:data["url"]=public_url(p.data.get("url"))
    if p.kind=="VIDEO" and p.data.get("url"):data["url"]=public_url(p.data["url"])
    if p.kind in {"WEBINAR","ACTIVITY"}:
        if not p.starts_at or not p.ends_at or not p.starts_at.tzinfo or not p.ends_at.tzinfo or p.starts_at>=p.ends_at:raise HTTPException(422,"Enter timezone-aware start/end times in order")
    elif p.capacity is not None:raise HTTPException(422,"Capacity is available for activities and webinars only")
    if p.kind in {"SURVEY","QUESTION_BANK"}:
        questions=p.data.get("questions")
        if not isinstance(questions,list) or not 1<=len(questions)<=50:raise HTTPException(422,"Enter 1 to 50 questions")
        cleaned=[]
        for q in questions:
            if not isinstance(q,dict) or not isinstance(q.get("prompt"),str) or not 1<=len(q["prompt"].strip())<=1000:raise HTTPException(422,"Every question requires a prompt")
            choices=q.get("choices",[])
            if not isinstance(choices,list) or len(choices)>8 or any(not isinstance(x,str) or not 1<=len(x.strip())<=300 for x in choices) or len(set(choices))!=len(choices):raise HTTPException(422,"Choices must be nonempty, bounded and distinct")
            clean={"prompt":q["prompt"].strip(),"choices":choices}
            if p.kind=="QUESTION_BANK":
                if len(choices)<2 or q.get("answer") not in choices:raise HTTPException(422,"Question bank questions require choices and a correct answer")
                clean["answer"]=q["answer"]
            cleaned.append(clean)
        data["questions"]=cleaned
        if p.kind=="QUESTION_BANK":
            for key in ["subject","academic_year"]:
                value=p.data.get(key)
                if not isinstance(value,str) or not 1<=len(value.strip())<=100:raise HTTPException(422,"Question banks require subject and academic year")
                data[key]=value.strip()
    if p.kind=="MAILING_GROUP":
        from .communication import recipients
        ids=p.data.get("member_ids")
        if not isinstance(ids,list) or not 1<=len(ids)<=5000 or any(type(x)is not int or x<=0 for x in ids) or len(set(ids))!=len(ids):raise HTTPException(422,"Select distinct eligible mailing recipients")
        eligible=set(db.scalars(recipients(db,u).where(User.id.in_(ids)).with_only_columns(User.id)))
        if set(ids)!=eligible:raise HTTPException(422,"Mailing recipients must remain within your communication scope")
        data["member_ids"]=ids
    return {"campus_id":campus,"group_id":p.group_id,"title":p.title.strip(),"details":p.details.strip(),"starts_at":p.starts_at.astimezone(timezone.utc).isoformat() if p.starts_at else "","ends_at":p.ends_at.astimezone(timezone.utc).isoformat() if p.ends_at else "","capacity":p.capacity,"data_json":json.dumps(data)}

def serialize(db,u,row):
    data=json.loads(row.data_json)
    if row.kind=="QUESTION_BANK" and row.created_by!=u.id and u.role not in PUBLISHERS:data["questions"]=[{k:v for k,v in q.items() if k!="answer"} for q in data.get("questions",[])]
    mine=db.scalar(select(CommunityParticipation).where(CommunityParticipation.item_id==row.id,CommunityParticipation.tenant_id==u.tenant_id,CommunityParticipation.user_id==u.id))
    if row.kind=="WEBINAR" and row.created_by!=u.id and u.role not in {"Institution Admin","Campus Admin"}:data.pop("url",None)
    assets=list(db.execute(select(CommunityAsset.id,CommunityAsset.filename,CommunityAsset.mime,func.length(CommunityAsset.content).label("size")).where(CommunityAsset.item_id==row.id,CommunityAsset.tenant_id==u.tenant_id)))
    return {"id":row.id,"kind":row.kind,"title":row.title,"details":row.details,"status":row.status,"group_id":row.group_id,"created_by":row.created_by,"starts_at":row.starts_at,"ends_at":row.ends_at,"capacity":row.capacity,"enrolled":row.enrolled,"version":row.version,"data":data,"mine":{"status":mine.status,"data":json.loads(mine.data_json)} if mine else None,"assets":[{"id":a.id,"filename":a.filename,"mime":a.mime,"size":a.size} for a in assets],"can_manage":(row.created_by==u.id or u.role in {"Institution Admin","Campus Admin"}) and (allowed(db,u,PAGES[row.kind],"update") or (row.kind=="FORUM" and allowed(db,u,PAGES[row.kind],"submit")))}

@router.get("/items")
def list_items(kind:Kind,u=Depends(require_op("community.read")),db:Session=Depends(get_db),offset:int=Query(0,ge=0),limit:int=Query(50,ge=1,le=100)):
    ensure(db,u,(PAGES[kind],"view"))
    q=scoped(db,u).where(CommunityItem.kind==kind)
    if kind=="MAILING_GROUP" and u.role!="Institution Admin":q=q.where(CommunityItem.created_by==u.id)
    return [serialize(db,u,row) for row in db.scalars(q.order_by(CommunityItem.id.desc()).offset(offset).limit(limit))]

@router.post("/items",status_code=201)
def create_item(p:ItemIn,u=Depends(require_op("community.write")),db:Session=Depends(get_db)):
    ensure(db,u,(PAGES[p.kind],"create"),(PAGES[p.kind],"submit") if p.kind=="FORUM" else (PAGES[p.kind],"create"))
    if u.role not in PUBLISHERS and not (p.kind=="FORUM" and u.role in {"Student","Parent / Guardian"}):raise HTTPException(403,"Catalogue authoring denied")
    row=CommunityItem(tenant_id=u.tenant_id,created_by=u.id,kind=p.kind,**normalized(db,u,p))
    db.add(row);db.flush();audit(db,u,"CATALOGUE_CREATE",row);commit(db);return serialize(db,u,row)

@router.put("/items/{id}")
def edit_item(id:int,p:EditIn,u=Depends(require_op("community.write")),db:Session=Depends(get_db)):
    row=item(db,u,id);author(db,u,row)
    if row.kind!=p.kind or row.status!="Draft":raise HTTPException(409,"Only draft content can be edited; archive published content instead")
    values=normalized(db,u,p)
    changed=db.execute(update(CommunityItem).where(CommunityItem.id==id,CommunityItem.version==p.version,CommunityItem.status=="Draft").values(**values,version=CommunityItem.version+1))
    if changed.rowcount!=1:raise HTTPException(409,"Item changed; refresh before editing")
    audit(db,u,"CATALOGUE_EDIT",row);commit(db);db.refresh(row);return serialize(db,u,row)

@router.post("/items/{id}/state")
def change_state(id:int,p:StateIn,u=Depends(require_op("community.write")),db:Session=Depends(get_db)):
    row=item(db,u,id);author(db,u,row)
    if (row.status,p.status) not in {("Draft","Published"),("Published","Archived")}:raise HTTPException(409,"Invalid publication transition")
    if p.status=="Published":
        ensure(db,u,(PAGES[row.kind],"publish"),(PAGES[row.kind],"submit") if row.kind=="FORUM" else (PAGES[row.kind],"publish"))
        count=db.scalar(select(func.count()).select_from(CommunityAsset).where(CommunityAsset.item_id==row.id))
        if row.kind=="GALLERY" and not count:raise HTTPException(422,"Upload at least one image before publishing")
        if row.kind=="VIDEO" and not count and not json.loads(row.data_json).get("url"):raise HTTPException(422,"Upload a video or provide its HTTPS viewing URL")
    changed=db.execute(update(CommunityItem).where(CommunityItem.id==id,CommunityItem.version==p.version,CommunityItem.status==row.status).values(status=p.status,version=CommunityItem.version+1))
    if changed.rowcount!=1:raise HTTPException(409,"Item changed; refresh before publishing")
    audit(db,u,"CATALOGUE_STATE",row);commit(db);db.refresh(row);return serialize(db,u,row)

@router.post("/items/{id}/participate")
def participate(id:int,p:AnswerIn,u=Depends(require_op("community.participate")),db:Session=Depends(get_db)):
    row=item(db,u,id);ensure(db,u,(PAGES[row.kind],"submit"))
    if row.status!="Published" or row.kind not in {"ACTIVITY","WEBINAR","SURVEY","QUESTION_BANK","NEWS","CIRCULAR","VIDEO"}:raise HTTPException(409,"This item does not accept participation")
    if row.kind not in {"ACTIVITY","WEBINAR"} and db.execute(update(CommunityItem).where(CommunityItem.id==id,CommunityItem.status=="Published",CommunityItem.version==row.version).values(version=CommunityItem.version)).rowcount!=1:raise HTTPException(409,"Item closed during submission")
    previous=db.scalar(select(CommunityParticipation).where(CommunityParticipation.item_id==id,CommunityParticipation.user_id==u.id,CommunityParticipation.tenant_id==u.tenant_id).with_for_update())
    data={}
    if row.kind in {"ACTIVITY","WEBINAR"}:
        if row.ends_at and datetime.now(timezone.utc)>=datetime.fromisoformat(row.ends_at):raise HTTPException(409,"This event has ended")
        if p.withdraw:
            if previous and previous.status=="Active":
                changed=db.execute(update(CommunityParticipation).where(CommunityParticipation.id==previous.id,CommunityParticipation.status=="Active").values(status="Withdrawn",updated_at=utcnow()))
                if changed.rowcount:db.execute(update(CommunityItem).where(CommunityItem.id==id,CommunityItem.enrolled>0).values(enrolled=CommunityItem.enrolled-1))
            commit(db);db.refresh(row);return serialize(db,u,row)
        if previous and previous.status=="Active":return serialize(db,u,row)
        condition=CommunityItem.id==id
        if row.capacity is not None:condition=and_(condition,CommunityItem.enrolled<CommunityItem.capacity)
        if db.execute(update(CommunityItem).where(condition,CommunityItem.status=="Published").values(enrolled=CommunityItem.enrolled+1)).rowcount!=1:raise HTTPException(409,"No places remain or item was withdrawn")
    elif p.withdraw:raise HTTPException(422,"Only event registrations can be withdrawn")
    elif row.kind in {"SURVEY","QUESTION_BANK"}:
        questions=json.loads(row.data_json)["questions"]
        if len(p.answers)!=len(questions) or any(not value.strip() or len(value)>2000 for value in p.answers):raise HTTPException(422,"Answer every question within the size limit")
        for q,value in zip(questions,p.answers):
            if q["choices"] and value not in q["choices"]:raise HTTPException(422,"Choose an offered answer")
        data={"answers":p.answers}
        if row.kind=="QUESTION_BANK":data.update(score=sum(q["answer"]==answer for q,answer in zip(questions,p.answers)),total=len(questions))
    if previous:previous.status="Active";previous.data_json=json.dumps(data);previous.updated_at=utcnow()
    else:db.add(CommunityParticipation(tenant_id=u.tenant_id,item_id=id,user_id=u.id,data_json=json.dumps(data)))
    audit(db,u,"CATALOGUE_PARTICIPATE",row);commit(db);db.refresh(row);return serialize(db,u,row)

@router.get("/items/{id}/responses")
def responses(id:int,u=Depends(require_op("community.read")),db:Session=Depends(get_db),offset:int=Query(0,ge=0),limit:int=Query(50,ge=1,le=100)):
    row=item(db,u,id);author(db,u,row)
    return [{"user_id":p.user_id,"name":name,"status":p.status,"data":json.loads(p.data_json),"updated_at":p.updated_at.isoformat()+"Z"} for p,name in db.execute(select(CommunityParticipation,User.name).join(User,User.id==CommunityParticipation.user_id).where(CommunityParticipation.item_id==id,CommunityParticipation.tenant_id==u.tenant_id).order_by(CommunityParticipation.id).offset(offset).limit(limit))]

@router.get("/items/{id}/posts")
def posts(id:int,u=Depends(require_op("community.read")),db:Session=Depends(get_db),offset:int=Query(0,ge=0),limit:int=Query(50,ge=1,le=100)):
    row=item(db,u,id)
    if row.kind!="FORUM":raise HTTPException(404,"Discussion not found")
    return [{"id":p.id,"parent_id":p.parent_id,"author":name,"body":"[Removed]" if p.removed else p.body,"created_at":p.created_at.isoformat()+"Z","can_remove":p.user_id==u.id or row.created_by==u.id or u.role in {"Institution Admin","Campus Admin"}} for p,name in db.execute(select(CommunityPost,User.name).join(User,User.id==CommunityPost.user_id).where(CommunityPost.tenant_id==u.tenant_id,CommunityPost.item_id==id).order_by(CommunityPost.id).offset(offset).limit(limit))]

@router.post("/items/{id}/posts",status_code=201)
def add_post(id:int,p:PostIn,u=Depends(require_op("community.participate")),db:Session=Depends(get_db)):
    row=item(db,u,id);ensure(db,u,(PAGES[row.kind],"submit"))
    if row.kind!="FORUM" or row.status!="Published" or not p.body.strip():raise HTTPException(409,"Discussion is closed or reply is empty")
    if p.parent_id and not db.scalar(select(CommunityPost.id).where(CommunityPost.id==p.parent_id,CommunityPost.item_id==id,CommunityPost.tenant_id==u.tenant_id,CommunityPost.removed.is_(False))):raise HTTPException(404,"Reply target not found in this discussion")
    if db.execute(update(CommunityItem).where(CommunityItem.id==id,CommunityItem.status=="Published",CommunityItem.version==row.version).values(version=CommunityItem.version)).rowcount!=1:raise HTTPException(409,"Discussion closed during reply")
    post=CommunityPost(tenant_id=u.tenant_id,item_id=id,user_id=u.id,parent_id=p.parent_id,body=p.body.strip());db.add(post);audit(db,u,"DISCUSSION_REPLY",row);commit(db);return {"id":post.id}

@router.delete("/items/{id}/posts/{post_id}")
def remove_post(id:int,post_id:int,u=Depends(require_op("community.participate")),db:Session=Depends(get_db)):
    row=item(db,u,id);ensure(db,u,(PAGES[row.kind],"submit"))
    post=db.scalar(select(CommunityPost).where(CommunityPost.id==post_id,CommunityPost.item_id==id,CommunityPost.tenant_id==u.tenant_id))
    if not post:raise HTTPException(404,"Reply not found")
    if post.user_id!=u.id and row.created_by!=u.id and u.role not in {"Institution Admin","Campus Admin"}:raise HTTPException(403,"Reply moderation denied")
    post.removed=True;post.body="";audit(db,u,"DISCUSSION_REMOVE",row);commit(db);return {"removed":True}

@router.post("/items/{id}/join")
def join_webinar(id:int,u=Depends(require_op("community.participate")),db:Session=Depends(get_db)):
    row=item(db,u,id);ensure(db,u,(PAGES[row.kind],"submit"))
    if row.kind!="WEBINAR" or row.status!="Published":raise HTTPException(404,"Published webinar not found")
    registration=db.scalar(select(CommunityParticipation.id).where(CommunityParticipation.item_id==id,CommunityParticipation.user_id==u.id,CommunityParticipation.status=="Active"))
    if not registration:raise HTTPException(409,"Register for the webinar first")
    now=datetime.now(timezone.utc)
    from datetime import timedelta
    if now<datetime.fromisoformat(row.starts_at)-timedelta(minutes=15) or now>=datetime.fromisoformat(row.ends_at):raise HTTPException(409,"Webinar join window is not open")
    audit(db,u,"WEBINAR_JOIN",row);commit(db);return {"url":public_url(json.loads(row.data_json)["url"])}

@router.post("/items/{id}/assets",status_code=201)
async def upload_asset(id:int,upload:UploadFile=File(...),u=Depends(require_op("community.write")),db:Session=Depends(get_db)):
    row=item(db,u,id);author(db,u,row)
    if row.status!="Draft" or row.kind not in {"GALLERY","VIDEO","CIRCULAR","NEWS"}:raise HTTPException(409,"Attachments require a draft gallery, video, news or circular")
    expected_version=row.version
    content=await upload.read(20*1024*1024+1)
    if not content or len(content)>20*1024*1024:raise HTTPException(413,"File must be 1 byte to 20 MiB")
    mime=upload.content_type
    try:
        if row.kind=="VIDEO":
            if mime!="video/mp4" or len(content)<12 or content[4:8]!=b"ftyp":raise ValueError()
        elif mime in {"image/png","image/jpeg"}:
            from PIL import Image
            image=Image.open(io.BytesIO(content))
            if image.format!={"image/png":"PNG","image/jpeg":"JPEG"}[mime] or image.width*image.height>20000000:raise ValueError()
            image.verify()
        elif mime=="application/pdf" and row.kind in {"CIRCULAR","NEWS"}:
            from pypdf import PdfReader
            pdf=PdfReader(io.BytesIO(content),strict=True)
            if pdf.is_encrypted or not 1<=len(pdf.pages)<=100:raise ValueError()
        else:raise ValueError()
    except Exception:raise HTTPException(422,"Invalid or unsupported attachment content")
    if os.getenv("DOCUMENT_REQUIRE_CLAMAV","true").lower()=="true":
        try:
            with tempfile.TemporaryDirectory() as folder:
                from pathlib import Path
                path=Path(folder)/"scan.bin";path.write_bytes(content)
                result=subprocess.run(["clamscan","--no-summary",str(path)],capture_output=True,timeout=30)
            if result.returncode==1:raise HTTPException(422,"Unsafe attachment")
            if result.returncode!=0:raise HTTPException(503,"Attachment scanner unavailable")
        except (OSError,subprocess.TimeoutExpired):raise HTTPException(503,"Attachment scanner unavailable")
    total=db.scalar(select(func.coalesce(func.sum(func.length(CommunityAsset.content)),0)).where(CommunityAsset.item_id==id))
    if total+len(content)>50*1024*1024 or db.scalar(select(func.count()).select_from(CommunityAsset).where(CommunityAsset.item_id==id))>=20:raise HTTPException(413,"Item attachment quota reached")
    if db.execute(update(CommunityItem).where(CommunityItem.id==id,CommunityItem.status=="Draft",CommunityItem.version==expected_version).values(version=CommunityItem.version+1)).rowcount!=1:raise HTTPException(409,"Draft changed during upload; refresh and retry")
    asset=CommunityAsset(tenant_id=u.tenant_id,item_id=id,filename=(upload.filename or "attachment")[:180],mime=mime,content=content,digest=hashlib.sha256(content).hexdigest())
    db.add(asset);audit(db,u,"CATALOGUE_UPLOAD",row);commit(db);return {"id":asset.id}

@router.get("/items/{id}/assets/{asset_id}")
def download_asset(id:int,asset_id:int,u=Depends(require_op("community.read")),db:Session=Depends(get_db)):
    row=item(db,u,id)
    asset=db.scalar(select(CommunityAsset).where(CommunityAsset.id==asset_id,CommunityAsset.item_id==id,CommunityAsset.tenant_id==u.tenant_id))
    if not asset:raise HTTPException(404,"Attachment not found")
    extension={"image/png":"png","image/jpeg":"jpg","video/mp4":"mp4","application/pdf":"pdf"}[asset.mime]
    return Response(asset.content,media_type=asset.mime,headers={"Content-Disposition":f'attachment; filename="asset-{asset.id}.{extension}"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"})

@router.get("/birthdays")
def birthdays(day:date|None=None,u=Depends(require_op("community.birthdays")),db:Session=Depends(get_db)):
    from .communication import recipients
    day=day or date.today()
    eligible=recipients(db,u).where(User.role=="Student").with_only_columns(User.id)
    result=[]
    for profile,name in db.execute(select(StudentProfile,User.name).join(User,User.id==StudentProfile.user_id).where(StudentProfile.tenant_id==u.tenant_id,User.tenant_id==u.tenant_id,User.id.in_(eligible))):
        try:dob=date.fromisoformat(profile.date_of_birth)
        except ValueError:continue
        if (dob.month,dob.day)==(day.month,day.day):
            sent=db.scalar(select(BirthdayGreeting.id).where(BirthdayGreeting.tenant_id==u.tenant_id,BirthdayGreeting.sender_id==u.id,BirthdayGreeting.recipient_id==profile.user_id,BirthdayGreeting.day==day.isoformat()))
            result.append({"user_id":profile.user_id,"name":name,"sent":bool(sent)})
    return result[:500]

@router.post("/birthdays/send")
def send_birthdays(p:GreetingIn,u=Depends(require_op("community.birthdays")),db:Session=Depends(get_db)):
    from .communication import Message, Delivery, Preference, now
    ensure(db,u,("Birthday Greetings","message"))
    ensure(db,u,("Communication","message"),("Messages","message"))
    eligible={row["user_id"] for row in birthdays(date.today(),u,db)}
    if len(set(p.recipient_ids))!=len(p.recipient_ids) or not set(p.recipient_ids)<=eligible:raise HTTPException(422,"Select eligible students with a birthday today")
    sent=0
    for uid in p.recipient_ids:
        receipt=db.scalar(select(BirthdayGreeting.id).where(BirthdayGreeting.tenant_id==u.tenant_id,BirthdayGreeting.sender_id==u.id,BirthdayGreeting.recipient_id==uid,BirthdayGreeting.day==date.today().isoformat()))
        if receipt:continue
        message=Message(tenant_id=u.tenant_id,sender_id=u.id,title="Birthday greetings",body=p.body,due=now());db.add(message);db.flush()
        db.add(Delivery(tenant_id=u.tenant_id,message_id=message.id,user_id=uid,channel="app",status="Pending"))
        pref=db.scalar(select(Preference).where(Preference.tenant_id==u.tenant_id,Preference.user_id==uid))
        for channel in set(p.channels):
            if pref and getattr(pref,channel):db.add(Delivery(tenant_id=u.tenant_id,message_id=message.id,user_id=uid,channel=channel,status="Pending"))
        db.add(BirthdayGreeting(tenant_id=u.tenant_id,sender_id=u.id,recipient_id=uid,day=date.today().isoformat(),message_id=message.id));sent+=1
    db.add(Audit(tenant_id=u.tenant_id,actor=u.email,action="BIRTHDAY_GREETINGS",resource="community:birthdays",details=f"Queued {sent}"));commit(db);return {"queued":sent}


class GroupMessageIn(BaseModel):
    title:str=Field(min_length=1,max_length=180)
    body:str=Field(min_length=1,max_length=4000)
    channels:list[Literal["email","sms","push"]]=Field(default_factory=list,max_length=3)

@router.post("/items/{id}/message",status_code=201)
def message_group(id:int,p:GroupMessageIn,u=Depends(require_op("community.write")),db:Session=Depends(get_db)):
    from .communication import Compose,compose
    row=item(db,u,id)
    if row.kind!="MAILING_GROUP" or row.status!="Published":raise HTTPException(404,"Published mailing group not found")
    ensure(db,u,("Mailing Groups","message"));ensure(db,u,("Communication","message"))
    audit(db,u,"MAILING_GROUP_MESSAGE",row)
    return compose(Compose(title=p.title,body=p.body,recipient_ids=json.loads(row.data_json)["member_ids"],channels=p.channels),u,db)


def student_scope(db,u):
    query=select(User).where(User.tenant_id==u.tenant_id,User.role=="Student",User.is_active.is_(True))
    if u.role!="Institution Admin":query=query.where(User.campus_id==u.campus_id)
    if u.role=="Student":query=query.where(User.id==u.id)
    elif u.role=="Teacher":query=query.where(User.id.in_(select(AcademicAllocation.user_id).where(AcademicAllocation.tenant_id==u.tenant_id,AcademicAllocation.group_id.in_(groups_for(u)))))
    elif u.role=="Parent / Guardian":query=query.where(User.id.in_(select(ParentStudentLink.student_user_id).where(ParentStudentLink.tenant_id==u.tenant_id,ParentStudentLink.parent_user_id==u.id)))
    return query

def student_data(db,u,student):
    profile=db.scalar(select(StudentProfile).where(StudentProfile.user_id==student.id,StudentProfile.tenant_id==u.tenant_id))
    private=u.role!="Teacher"
    fields=["phone"]+(["date_of_birth","address","emergency_contact","blood_group"] if private else [])
    return {"id":student.id,"name":student.name,"email":student.email,"campus_id":student.campus_id,"private_fields":private,"can_edit":u.role in {"Institution Admin","Campus Admin"} and allowed(db,u,"Students","update") or u.role=="Student" and student.id==u.id,**{key:getattr(profile,key) if profile else "" for key in fields}}

@router.get("/students")
def student_profiles(search:str=Query("",max_length=100),offset:int=Query(0,ge=0),limit:int=Query(25,ge=1,le=100),u=Depends(require_op("community.students.read")),db:Session=Depends(get_db)):
    query=student_scope(db,u)
    if search.strip():query=query.where(or_(User.name.ilike("%"+search.strip()+"%"),User.email.ilike("%"+search.strip()+"%")))
    return [student_data(db,u,student) for student in db.scalars(query.order_by(User.name,User.id).offset(offset).limit(limit))]

@router.put("/students/{id}")
def edit_student_profile(id:int,p:ProfileIn,u=Depends(require_op("community.students.write")),db:Session=Depends(get_db)):
    student=db.scalar(student_scope(db,u).where(User.id==id))
    if not student:raise HTTPException(404,"Student profile not found")
    if u.role=="Student" and u.id!=id:raise HTTPException(403,"Only your own profile can be edited")
    if u.role!="Student":ensure(db,u,("Students","update"))
    if p.date_of_birth:
        try:dob=date.fromisoformat(p.date_of_birth)
        except ValueError:raise HTTPException(422,"Enter a valid date of birth")
        if dob>date.today():raise HTTPException(422,"Date of birth cannot be in the future")
    profile=db.scalar(select(StudentProfile).where(StudentProfile.user_id==id,StudentProfile.tenant_id==u.tenant_id))
    if not profile:profile=StudentProfile(user_id=id,tenant_id=u.tenant_id);db.add(profile)
    for key,value in p.model_dump().items():setattr(profile,key,value.strip())
    db.add(Audit(tenant_id=u.tenant_id,actor=u.email,action="STUDENT_PROFILE_UPDATE",resource=f"user:{id}",details="Scoped contact/profile update"));commit(db)
    return student_data(db,u,student)

@router.get("/staff")
def staff_directory(search:str=Query("",max_length=100),offset:int=Query(0,ge=0),limit:int=Query(25,ge=1,le=100),u=Depends(require_op("community.staff.read")),db:Session=Depends(get_db)):
    from .tenancy import tenant_people
    return [person for person in tenant_people(db,u.tenant_id,None if u.role in {"Institution Admin","HR"} else u.campus_id) if person["is_active"] and person["role"] not in {"Student","Parent / Guardian"} and (not search or search.lower() in (person["name"]+" "+person["email"]).lower())][offset:offset+limit]


@router.delete("/items/{id}/assets/{asset_id}")
def remove_draft_asset(id:int,asset_id:int,version:int=Query(...,ge=1),u=Depends(require_op("community.write")),db:Session=Depends(get_db)):
    row=item(db,u,id);author(db,u,row)
    asset=db.scalar(select(CommunityAsset).where(CommunityAsset.id==asset_id,CommunityAsset.item_id==id,CommunityAsset.tenant_id==u.tenant_id))
    if not asset:raise HTTPException(404,"Attachment not found")
    if db.execute(update(CommunityItem).where(CommunityItem.id==id,CommunityItem.status=="Draft",CommunityItem.version==version).values(version=CommunityItem.version+1)).rowcount!=1:raise HTTPException(409,"Draft changed or was published; refresh before removing an attachment")
    db.delete(asset);audit(db,u,"CATALOGUE_REMOVE_ASSET",row);commit(db);return {"removed":True}
