from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from .models import Notice, NoticeRead, User, Audit
from .database import get_db
from .security import current_user, require_roles
from .permissions import require_op

router=APIRouter(prefix="/api/v1/notices")
class NoticeIn(BaseModel):
    title:str=Field(min_length=1,max_length=180)
    body:str=Field(min_length=1,max_length=4000)

@router.get("")
def list_notices(offset:int=Query(0,ge=0),limit:int=Query(50,ge=1,le=100),user:User=Depends(require_op("notices.read")),db:Session=Depends(get_db)):
    st=select(Notice,NoticeRead.user_id).outerjoin(NoticeRead,(NoticeRead.notice_id==Notice.id)&(NoticeRead.user_id==user.id)).where(Notice.tenant_id==user.tenant_id).order_by(Notice.id.desc()).offset(offset).limit(limit)
    return [{"id":n.id,"title":n.title,"body":n.body,"read":uid is not None,"created_at":n.created_at.isoformat()} for n,uid in db.execute(st)]

@router.post("",status_code=201)
def create_notice(p:NoticeIn,user:User=Depends(require_op("notices.publish")),db:Session=Depends(get_db)):
    n=Notice(tenant_id=user.tenant_id,author_id=user.id,**p.model_dump());db.add(n);db.flush()
    db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="NOTICE_CREATE",resource=f"notice:{n.id}",details=""))
    db.commit();return {"id":n.id}

@router.put("/{nid}/read")
def mark_read(nid:int,user:User=Depends(require_op("notices.read")),db:Session=Depends(get_db)):
    if not db.scalar(select(Notice.id).where(Notice.id==nid,Notice.tenant_id==user.tenant_id)):raise HTTPException(404,"Notice not found")
    if not db.get(NoticeRead,(nid,user.id)):
        db.add(NoticeRead(notice_id=nid,user_id=user.id))
        try:db.commit()
        except IntegrityError:db.rollback()
    return {"read":True}
