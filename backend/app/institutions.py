from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Literal
from sqlalchemy import select
from sqlalchemy.orm import Session
from .database import get_db
from .models import Institution, Campus, User, Audit
from .security import current_user, require_roles

router=APIRouter(prefix="/api/v1")
class InstitutionIn(BaseModel):
    name: str=Field(min_length=1,max_length=180)
    kind: Literal["School","College","University"]
    academic_year: str=Field(default="",max_length=20)
    address: str=Field(default="",max_length=250)

class CampusIn(BaseModel):
    campus_code: int=Field(gt=0)
    name: str=Field(min_length=1,max_length=180)

@router.get("/institutions")
def institutions(user:User=Depends(current_user),db:Session=Depends(get_db)):
    row=db.get(Institution,user.tenant_id)
    return [{"id":user.tenant_id,"name":row.name if row else "GAINT Academy","kind":row.kind if row else None,"academic_year":row.academic_year if row else "","address":row.address if row else ""}]

@router.put("/institutions/current")
def configure(payload:InstitutionIn,user:User=Depends(require_roles("Institution Admin")),db:Session=Depends(get_db)):
    row=db.get(Institution,user.tenant_id)
    if row is None:
        row=Institution(id=user.tenant_id,**payload.model_dump());db.add(row)
    else:
        for k,v in payload.model_dump().items():setattr(row,k,v)
    db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="INSTITUTION_CONFIGURE",resource="institution",details="Configuration updated"))
    db.commit()
    return {"id":user.tenant_id,**payload.model_dump()}

@router.get("/campuses")
def campuses(user:User=Depends(current_user),db:Session=Depends(get_db)):
    st=select(Campus).where(Campus.tenant_id==user.tenant_id)
    if user.role not in {"Institution Admin","Auditor"}:st=st.where(Campus.campus_code==user.campus_id)
    return [{"campus_code":x.campus_code,"name":x.name} for x in db.scalars(st).all()]

@router.post("/campuses")
def create_campus(payload:CampusIn,user:User=Depends(require_roles("Institution Admin")),db:Session=Depends(get_db)):
    from sqlalchemy.exc import IntegrityError
    db.add(Campus(tenant_id=user.tenant_id,**payload.model_dump()))
    db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="CAMPUS_CREATE",resource="campus",details=str(payload.campus_code)))
    try:db.commit()
    except IntegrityError:
        db.rollback();raise HTTPException(409,"Campus code already exists")
    return payload.model_dump()
