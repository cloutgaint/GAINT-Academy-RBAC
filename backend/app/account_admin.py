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

class AccountStatusIn(BaseModel):
    is_active:bool

@router.patch("/accounts/{account_id}/status")
def account_status(account_id:int,payload:AccountStatusIn,user:User=Depends(admin),db:Session=Depends(get_db)):
    row=db.scalar(select(User).where(User.id==account_id,User.tenant_id==user.tenant_id,User.role!="Institution Admin"))
    if not row:
        raise HTTPException(404,"Account not found")
    if row.is_active and not payload.is_active:
        import secrets
        row.password_hash=hash_password(secrets.token_urlsafe(32))
    row.is_active=payload.is_active
    db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="ACCOUNT_STATUS",resource=f"user:{row.id}",details=str(payload.is_active)))
    db.commit()
    return {"id":row.id,"is_active":row.is_active}

@router.delete("/guardian-links/{parent_id}/{student_id}")
def unlink_guardian(parent_id:int,student_id:int,user:User=Depends(admin),db:Session=Depends(get_db)):
    row=db.scalar(select(ParentStudentLink).where(ParentStudentLink.tenant_id==user.tenant_id,ParentStudentLink.parent_user_id==parent_id,ParentStudentLink.student_user_id==student_id))
    if not row:
        raise HTTPException(404,"Link not found")
    db.delete(row)
    db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="GUARDIAN_UNLINK",resource=f"user:{student_id}",details=str(parent_id)))
    db.commit()
    return {"ok":True}

class PasswordResetIn(BaseModel):
    password:str=Field(min_length=12,max_length=72)

@router.put("/accounts/{account_id}/password")
def reset_password(account_id:int,payload:PasswordResetIn,user:User=Depends(admin),db:Session=Depends(get_db)):
    if len(payload.password.encode())>72:
        raise HTTPException(422,"Password exceeds 72 bytes")
    row=db.scalar(select(User).where(User.id==account_id,User.tenant_id==user.tenant_id,User.role!="Institution Admin"))
    if not row:
        raise HTTPException(404,"Account not found")
    row.password_hash=hash_password(payload.password)
    db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="PASSWORD_RESET",resource=f"user:{row.id}",details="Credentials replaced"))
    db.commit()
    return {"ok":True}

@router.get("/guardian-links")
def list_guardian_links(user:User=Depends(admin),db:Session=Depends(get_db)):
    return [{"parent_id":x.parent_user_id,"student_id":x.student_user_id,"relationship":x.relationship} for x in db.scalars(select(ParentStudentLink).where(ParentStudentLink.tenant_id==user.tenant_id)).all()]
