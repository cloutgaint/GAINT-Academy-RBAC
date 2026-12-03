from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .database import get_db
from .models import User, Campus, ParentStudentLink, Audit
from .security import require_roles, hash_password
from .rbac import ROLE_MENUS

router=APIRouter(prefix="/api/v1/admin")
admin=require_roles("Institution Admin")

class AccountIn(BaseModel):
    email:str=Field(min_length=3,max_length=180)
    name:str=Field(min_length=1,max_length=120)
    role:str
    campus_id:int=Field(gt=0)
    password:str=Field(min_length=12,max_length=72)

class LinkIn(BaseModel):
    parent_id:int
    student_id:int
    relationship:str=Field(default="Guardian",min_length=1,max_length=40)

@router.post("/accounts",status_code=201)
def create_account(payload:AccountIn,user:User=Depends(admin),db:Session=Depends(get_db)):
    email=payload.email.strip().lower()
    if "@" not in email or payload.role not in ROLE_MENUS or payload.role=="Institution Admin" or len(payload.password.encode())>72:
        raise HTTPException(422,"Invalid account details or restricted role")
    if payload.campus_id!=user.campus_id and not db.scalar(select(Campus).where(Campus.tenant_id==user.tenant_id,Campus.campus_code==payload.campus_id)):
        raise HTTPException(422,"Campus not found")
    row=User(email=email,name=payload.name,role=payload.role,campus_id=payload.campus_id,tenant_id=user.tenant_id,password_hash=hash_password(payload.password),is_active=True)
    db.add(row)
    try:
        db.flush()
        db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="ACCOUNT_CREATE",resource=f"user:{row.id}",details=payload.role))
        db.commit()
    except IntegrityError:
        db.rollback();raise HTTPException(409,"Account already exists")
    return {"id":row.id,"email":row.email,"role":row.role}

@router.post("/guardian-links",status_code=201)
def link_guardian(payload:LinkIn,user:User=Depends(admin),db:Session=Depends(get_db)):
    parent=db.get(User,payload.parent_id);student=db.get(User,payload.student_id)
    if not parent or not student or parent.tenant_id!=user.tenant_id or student.tenant_id!=user.tenant_id or parent.role!="Parent / Guardian" or student.role!="Student" or not parent.is_active or not student.is_active:
        raise HTTPException(404,"Eligible accounts not found")
    db.add(ParentStudentLink(parent_user_id=parent.id,student_user_id=student.id,tenant_id=user.tenant_id,relationship=payload.relationship))
    db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="GUARDIAN_LINK",resource=f"user:{student.id}",details=str(parent.id)))
    try:db.commit()
    except IntegrityError:
        db.rollback();raise HTTPException(409,"Link already exists")
    return {"ok":True}
