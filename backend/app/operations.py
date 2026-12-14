from datetime import date
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select, update
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from .models import StaffLeave, LibraryCopy, User, Audit
from .database import get_db
from .security import current_user, require_roles
from .permissions import require_op
from .hr_models import Employee, LeaveAllowance

router=APIRouter(prefix="/api/v1/operations")
def audit(db,u,action,resource):
    db.add(Audit(tenant_id=u.tenant_id,actor=u.email,action=action,resource=str(resource),details=""))

class LeaveIn(BaseModel):
    start_day:date
    end_day:date
    reason:str=Field(min_length=1,max_length=2000)

@router.get("/leave")
def leaves(u:User=Depends(require_op("staff_leave.read")),db:Session=Depends(get_db)):
    q=select(StaffLeave).where(StaffLeave.tenant_id==u.tenant_id)
    if u.role=="Teacher":q=q.where(StaffLeave.user_id==u.id)
    return [{"id":x.id,"user_id":x.user_id,"start_day":x.start_day,"end_day":x.end_day,"reason":x.reason,"status":x.status} for x in db.scalars(q.order_by(StaffLeave.id.desc()).limit(200))]

@router.post("/leave",status_code=201)
def request_leave(p:LeaveIn,u:User=Depends(require_op("staff_leave.request")),db:Session=Depends(get_db)):
    if p.end_day<p.start_day:raise HTTPException(422,"Invalid date range")
    a,b=p.start_day.isoformat(),p.end_day.isoformat()
    if db.scalar(select(StaffLeave.id).where(StaffLeave.tenant_id==u.tenant_id,StaffLeave.user_id==u.id,StaffLeave.status.in_(["Pending","Approved"]),StaffLeave.start_day<=b,StaffLeave.end_day>=a)):raise HTTPException(409,"Overlapping leave request")
    x=StaffLeave(tenant_id=u.tenant_id,user_id=u.id,start_day=a,end_day=b,reason=p.reason);db.add(x);db.flush();audit(db,u,"LEAVE_REQUEST",x.id);db.commit();return {"id":x.id}

class Decision(BaseModel):
    status:Literal["Approved","Rejected"]

@router.put("/leave/{lid}")
def decide(lid:int,p:Decision,u:User=Depends(require_op("staff_leave.decide")),db:Session=Depends(get_db)):
    leave=db.scalar(select(StaffLeave).where(StaffLeave.id==lid,StaffLeave.tenant_id==u.tenant_id,StaffLeave.user_id!=u.id,StaffLeave.status=="Pending").with_for_update())
    if not leave:raise HTTPException(409,"Request unavailable for approval")
    if p.status=="Approved":
        employee=db.scalar(select(Employee).where(Employee.tenant_id==u.tenant_id,Employee.user_id==leave.user_id).with_for_update())
        if employee:
            from .hr import used_days
            start,end=date.fromisoformat(leave.start_day),date.fromisoformat(leave.end_day)
            for year in range(start.year,end.year+1):
                allowance=db.scalar(select(LeaveAllowance).where(LeaveAllowance.tenant_id==u.tenant_id,LeaveAllowance.employee_id==employee.id,LeaveAllowance.year==year))
                days=(min(end,date(year,12,31))-max(start,date(year,1,1))).days+1
                if not allowance or used_days(db,u,employee,year)+days>allowance.days:raise HTTPException(409,"Insufficient annual leave balance")
    result=db.execute(update(StaffLeave).where(StaffLeave.id==lid,StaffLeave.tenant_id==u.tenant_id,StaffLeave.user_id!=u.id,StaffLeave.status=="Pending").values(status=p.status))
    if result.rowcount!=1:raise HTTPException(409,"Request unavailable for approval")
    audit(db,u,"LEAVE_"+p.status.upper(),lid);db.commit();return {"status":p.status}

class CopyIn(BaseModel):
    accession:str=Field(min_length=1,max_length=80)
    title:str=Field(min_length=1,max_length=180)

@router.get("/library")
def copies(u:User=Depends(require_op("library.read")),db:Session=Depends(get_db)):
    q=select(LibraryCopy).where(LibraryCopy.tenant_id==u.tenant_id)
    if u.role=="Student":q=q.where(LibraryCopy.campus_id==u.campus_id)
    return [{"id":x.id,"title":x.title,"accession":x.accession,"available":x.borrower_id is None,"borrower_id":x.borrower_id if u.role=="Institution Admin" or x.borrower_id==u.id else None,"due_day":x.due_day if u.role=="Institution Admin" or x.borrower_id==u.id else ""} for x in db.scalars(q.order_by(LibraryCopy.id.desc()).limit(200))]

@router.post("/library",status_code=201)
def add_copy(p:CopyIn,u:User=Depends(require_op("library.manage")),db:Session=Depends(get_db)):
    x=LibraryCopy(tenant_id=u.tenant_id,campus_id=u.campus_id,**p.model_dump());db.add(x)
    try:db.flush();audit(db,u,"LIBRARY_ADD",x.id);db.commit()
    except IntegrityError:db.rollback();raise HTTPException(409,"Accession already exists")
    return {"id":x.id}

class IssueIn(BaseModel):
    student_id:int
    due_day:date

@router.post("/library/{cid}/issue")
def issue(cid:int,p:IssueIn,u:User=Depends(require_op("library.circulate")),db:Session=Depends(get_db)):
    x=db.scalar(select(LibraryCopy).where(LibraryCopy.id==cid,LibraryCopy.tenant_id==u.tenant_id))
    student=db.get(User,p.student_id)
    if not x or not student or student.tenant_id!=u.tenant_id or student.campus_id!=x.campus_id or student.role!="Student" or not student.is_active:raise HTTPException(404,"Copy or student unavailable")
    if p.due_day<date.today():raise HTTPException(422,"Invalid due date")
    result=db.execute(update(LibraryCopy).where(LibraryCopy.id==cid,LibraryCopy.tenant_id==u.tenant_id,LibraryCopy.borrower_id.is_(None)).values(borrower_id=student.id,due_day=p.due_day.isoformat()))
    if result.rowcount!=1:raise HTTPException(409,"Copy already issued")
    audit(db,u,"LIBRARY_ISSUE",cid);db.commit();return {"ok":True}

@router.post("/library/{cid}/return")
def return_copy(cid:int,u:User=Depends(require_op("library.circulate")),db:Session=Depends(get_db)):
    result=db.execute(update(LibraryCopy).where(LibraryCopy.id==cid,LibraryCopy.tenant_id==u.tenant_id,LibraryCopy.borrower_id.is_not(None)).values(borrower_id=None,due_day=""))
    if result.rowcount!=1:raise HTTPException(409,"No active loan")
    audit(db,u,"LIBRARY_RETURN",cid);db.commit();return {"ok":True}
