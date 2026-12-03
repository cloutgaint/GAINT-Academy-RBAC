from datetime import date
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from .database import get_db
from .models import AcademicGroup, AcademicAllocation, AttendanceEntry, User, ParentStudentLink, Audit, Campus
from .security import current_user, require_roles

router=APIRouter(prefix="/api/v1/academic")
admin=require_roles("Institution Admin")
class GroupIn(BaseModel):
    code:str=Field(min_length=1,max_length=80)
    name:str=Field(min_length=1,max_length=180)
    academic_year:str=Field(min_length=1,max_length=20)
    campus_id:int=Field(gt=0)
class AllocationIn(BaseModel):
    user_id:int
class AttendanceIn(BaseModel):
    student_id:int
    day:date
    status:Literal["Present","Absent","Late","Excused"]

def commit(db):
    try:db.commit()
    except IntegrityError:
        db.rollback();raise HTTPException(409,"Duplicate or conflicting record")

def log(db,user,action,resource):
    db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action=action,resource=resource,details=""))

def group_query(user):
    st=select(AcademicGroup).where(AcademicGroup.tenant_id==user.tenant_id)
    if user.role=="Institution Admin":return st
    if user.role not in {"Teacher","Student","Parent / Guardian"}:raise HTTPException(403,"Academic access denied")
    if user.role in {"Teacher","Student"}:st=st.where(AcademicGroup.campus_id==user.campus_id)
    ids=[user.id]
    if user.role=="Parent / Guardian":
        ids=select(ParentStudentLink.student_user_id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.parent_user_id==user.id,ParentStudentLink.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True))
    return st.where(AcademicGroup.id.in_(select(AcademicAllocation.group_id).where(AcademicAllocation.tenant_id==user.tenant_id,AcademicAllocation.user_id.in_(ids))))

def group(db,user,gid):
    g=db.scalar(group_query(user).where(AcademicGroup.id==gid))
    if not g:raise HTTPException(404,"Group not found")
    return g

@router.get("/groups")
def groups(user:User=Depends(current_user),db:Session=Depends(get_db)):
    return [{"id":g.id,"name":g.name,"code":g.code,"academic_year":g.academic_year,"campus_id":g.campus_id} for g in db.scalars(group_query(user)).all()]

@router.post("/groups",status_code=201)
def create_group(p:GroupIn,user:User=Depends(admin),db:Session=Depends(get_db)):
    if p.campus_id!=user.campus_id and not db.scalar(select(Campus).where(Campus.tenant_id==user.tenant_id,Campus.campus_code==p.campus_id)):raise HTTPException(422,"Unknown campus")
    g=AcademicGroup(tenant_id=user.tenant_id,**p.model_dump());db.add(g);log(db,user,"GROUP_CREATE",p.code);commit(db);return {"id":g.id}

@router.post("/groups/{gid}/allocations",status_code=201)
def allocate(gid:int,p:AllocationIn,user:User=Depends(admin),db:Session=Depends(get_db)):
    g=group(db,user,gid);u=db.get(User,p.user_id)
    if not u or u.tenant_id!=user.tenant_id or u.campus_id!=g.campus_id or u.role not in {"Teacher","Student"} or not u.is_active:raise HTTPException(404,"Eligible account not found")
    db.add(AcademicAllocation(group_id=gid,user_id=u.id,tenant_id=user.tenant_id));log(db,user,"ACADEMIC_ALLOCATE",str(gid));commit(db);return {"ok":True}

@router.get("/groups/{gid}/students")
def students(gid:int,user:User=Depends(require_roles("Institution Admin","Teacher")),db:Session=Depends(get_db)):
    g=group(db,user,gid)
    return [{"id":u.id,"name":u.name} for u in db.scalars(select(User).join(AcademicAllocation,AcademicAllocation.user_id==User.id).where(AcademicAllocation.group_id==gid,AcademicAllocation.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.campus_id==g.campus_id,User.role=="Student",User.is_active.is_(True))).all()]

@router.post("/groups/{gid}/attendance")
def attendance(gid:int,p:AttendanceIn,user:User=Depends(require_roles("Institution Admin","Teacher")),db:Session=Depends(get_db)):
    g=group(db,user,gid)
    if p.student_id not in {s["id"] for s in students(gid,user,db)}:raise HTTPException(404,"Student not enrolled")
    if p.day>date.today():raise HTTPException(422,"Future attendance not allowed")
    day=p.day.isoformat()
    row=db.scalar(select(AttendanceEntry).where(AttendanceEntry.tenant_id==user.tenant_id,AttendanceEntry.group_id==gid,AttendanceEntry.student_id==p.student_id,AttendanceEntry.day==day))
    if row:row.status=p.status
    else:db.add(AttendanceEntry(tenant_id=user.tenant_id,group_id=gid,student_id=p.student_id,day=day,status=p.status))
    log(db,user,"ATTENDANCE_SAVE",str(gid));commit(db);return {"ok":True}

@router.get("/groups/{gid}/attendance")
def read_attendance(gid:int,user:User=Depends(current_user),db:Session=Depends(get_db)):
    group(db,user,gid)
    st=select(AttendanceEntry).where(AttendanceEntry.tenant_id==user.tenant_id,AttendanceEntry.group_id==gid)
    if user.role=="Student":st=st.where(AttendanceEntry.student_id==user.id)
    elif user.role=="Parent / Guardian":
        st=st.where(AttendanceEntry.student_id.in_(select(ParentStudentLink.student_user_id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.parent_user_id==user.id,ParentStudentLink.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True))))
    return [{"student_id":a.student_id,"day":a.day,"status":a.status} for a in db.scalars(st.order_by(AttendanceEntry.day.desc()).limit(500)).all()]

from .models import AcademicItem

class ItemIn(BaseModel):
    kind:Literal["Timetable","Homework","Assignments","Exams"]
    title:str=Field(min_length=1,max_length=180)
    subject:str=Field(min_length=1,max_length=100)
    day:date
    details:str=Field(default="",max_length=4000)

@router.post("/groups/{gid}/items",status_code=201)
def create_item(gid:int,p:ItemIn,user:User=Depends(require_roles("Institution Admin","Teacher")),db:Session=Depends(get_db)):
    group(db,user,gid)
    if p.kind=="Timetable" and user.role!="Institution Admin":raise HTTPException(403,"Only administrators manage timetables")
    row=AcademicItem(tenant_id=user.tenant_id,group_id=gid,author_id=user.id,**p.model_dump(exclude={"day"}),day=p.day.isoformat())
    db.add(row);log(db,user,"ACADEMIC_ITEM_CREATE",str(gid));commit(db)
    return {"id":row.id}

@router.get("/groups/{gid}/items")
def read_items(gid:int,kind:Literal["Timetable","Homework","Assignments","Exams"],user:User=Depends(current_user),db:Session=Depends(get_db)):
    group(db,user,gid)
    return [{"id":x.id,"title":x.title,"subject":x.subject,"day":x.day,"details":x.details} for x in db.scalars(select(AcademicItem).where(AcademicItem.tenant_id==user.tenant_id,AcademicItem.group_id==gid,AcademicItem.kind==kind).order_by(AcademicItem.day.desc(),AcademicItem.id.desc()).limit(500)).all()]

from .models import AcademicSubmission

class SubmissionIn(BaseModel):
    answer:str=Field(min_length=1,max_length=20000)

class GradeIn(BaseModel):
    student_id:int
    marks:int=Field(ge=0,le=100)
    feedback:str=Field(default="",max_length=4000)

def academic_item(db,user,gid,iid):
    group(db,user,gid)
    row=db.scalar(select(AcademicItem).where(AcademicItem.id==iid,AcademicItem.group_id==gid,AcademicItem.tenant_id==user.tenant_id))
    if not row:raise HTTPException(404,"Item not found")
    return row

@router.post("/groups/{gid}/items/{iid}/submission",status_code=201)
def submit(gid:int,iid:int,p:SubmissionIn,user:User=Depends(require_roles("Student")),db:Session=Depends(get_db)):
    item=academic_item(db,user,gid,iid)
    if item.kind not in {"Homework","Assignments"}:raise HTTPException(422,"Not a submission activity")
    if date.today().isoformat()>item.day:raise HTTPException(422,"Submission deadline passed")
    db.add(AcademicSubmission(tenant_id=user.tenant_id,item_id=iid,student_id=user.id,answer=p.answer))
    log(db,user,"ACADEMIC_SUBMIT",str(iid));commit(db);return {"ok":True}

@router.put("/groups/{gid}/items/{iid}/grade")
def grade(gid:int,iid:int,p:GradeIn,user:User=Depends(require_roles("Institution Admin","Teacher")),db:Session=Depends(get_db)):
    item=academic_item(db,user,gid,iid)
    if item.kind not in {"Homework","Assignments","Exams"}:raise HTTPException(422,"Not a graded activity")
    if p.student_id not in {s["id"] for s in students(gid,user,db)}:raise HTTPException(404,"Student not enrolled")
    row=db.scalar(select(AcademicSubmission).where(AcademicSubmission.tenant_id==user.tenant_id,AcademicSubmission.item_id==iid,AcademicSubmission.student_id==p.student_id))
    if not row:
        if item.kind!="Exams":raise HTTPException(404,"Submission not found")
        row=AcademicSubmission(tenant_id=user.tenant_id,item_id=iid,student_id=p.student_id);db.add(row)
    if row.published:raise HTTPException(409,"Published grade cannot be changed")
    row.marks=p.marks;row.feedback=p.feedback
    log(db,user,"ACADEMIC_GRADE",str(iid));commit(db);return {"ok":True}

@router.post("/groups/{gid}/items/{iid}/publish")
def publish(gid:int,iid:int,user:User=Depends(require_roles("Institution Admin")),db:Session=Depends(get_db)):
    academic_item(db,user,gid,iid)
    rows=db.scalars(select(AcademicSubmission).where(AcademicSubmission.tenant_id==user.tenant_id,AcademicSubmission.item_id==iid,AcademicSubmission.marks.is_not(None))).all()
    for row in rows:row.published=True
    log(db,user,"ACADEMIC_PUBLISH",str(iid));commit(db);return {"published":len(rows)}

@router.get("/groups/{gid}/items/{iid}/submissions")
def submissions(gid:int,iid:int,user:User=Depends(current_user),db:Session=Depends(get_db)):
    academic_item(db,user,gid,iid)
    st=select(AcademicSubmission).where(AcademicSubmission.tenant_id==user.tenant_id,AcademicSubmission.item_id==iid)
    staff=user.role in {"Institution Admin","Teacher"}
    if user.role=="Student":st=st.where(AcademicSubmission.student_id==user.id)
    elif user.role=="Parent / Guardian":st=st.where(AcademicSubmission.student_id.in_(select(ParentStudentLink.student_user_id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.parent_user_id==user.id,ParentStudentLink.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True))))
    return [{"student_id":x.student_id,"answer":x.answer,"marks":x.marks if staff or x.published else None,"feedback":x.feedback if staff or x.published else "","published":x.published} for x in db.scalars(st.limit(500)).all()]

@router.get("/groups/{gid}/results")
def results(gid:int,user:User=Depends(current_user),db:Session=Depends(get_db)):
    group(db,user,gid)
    st=select(AcademicSubmission,AcademicItem).join(AcademicItem,AcademicItem.id==AcademicSubmission.item_id).where(AcademicItem.group_id==gid,AcademicItem.tenant_id==user.tenant_id,AcademicSubmission.tenant_id==user.tenant_id,AcademicSubmission.published.is_(True))
    if user.role=="Student":st=st.where(AcademicSubmission.student_id==user.id)
    elif user.role=="Parent / Guardian":
        st=st.where(AcademicSubmission.student_id.in_(select(ParentStudentLink.student_user_id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.parent_user_id==user.id,ParentStudentLink.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True))))
    return [{"student_id":r.student_id,"title":i.title,"subject":i.subject,"kind":i.kind,"day":i.day,"marks":r.marks,"feedback":r.feedback} for r,i in db.execute(st.order_by(AcademicItem.day.desc()).limit(500)).all()]
