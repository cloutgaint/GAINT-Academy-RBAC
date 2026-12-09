from datetime import date
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Header
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from .database import get_db
from .models import AcademicGroup, AcademicAllocation, AttendanceEntry, User, ParentStudentLink, Audit, Campus
from .security import current_user, require_roles
from .permissions import require_op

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
    expected_status:Literal["Present","Absent","Late","Excused"]|None=None
    expected_revision:int|None=Field(default=None,ge=1)

def commit(db):
    try:db.commit()
    except IntegrityError:
        db.rollback();raise HTTPException(409,"Duplicate or conflicting record")

def log(db,user,action,resource):
    db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action=action,resource=resource,details=""))

def group_query(user):
    st=select(AcademicGroup).where(AcademicGroup.tenant_id==user.tenant_id)
    if user.role=="Institution Admin":return st
    if user.role=="Campus Admin":return st.where(AcademicGroup.campus_id==user.campus_id)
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
def groups(user:User=Depends(require_op("academic.groups.read")),db:Session=Depends(get_db)):
    return [{"id":g.id,"name":g.name,"code":g.code,"academic_year":g.academic_year,"campus_id":g.campus_id} for g in db.scalars(group_query(user)).all()]

@router.post("/groups",status_code=201)
def create_group(p:GroupIn,user:User=Depends(require_op("academic.groups.create")),db:Session=Depends(get_db)):
    if p.campus_id!=user.campus_id and not db.scalar(select(Campus).where(Campus.tenant_id==user.tenant_id,Campus.campus_code==p.campus_id)):raise HTTPException(422,"Unknown campus")
    g=AcademicGroup(tenant_id=user.tenant_id,**p.model_dump());db.add(g);log(db,user,"GROUP_CREATE",p.code);commit(db);return {"id":g.id}

@router.post("/groups/{gid}/allocations",status_code=201)
def allocate(gid:int,p:AllocationIn,user:User=Depends(require_op("academic.groups.allocate")),db:Session=Depends(get_db)):
    g=group(db,user,gid);u=db.get(User,p.user_id)
    from .tenancy import tenant_role_of, campuses_of
    role=tenant_role_of(db,p.user_id,user.tenant_id)
    # Students must be home accounts; teachers may be home accounts or institution members.
    if not u or not u.is_active or role not in {"Teacher","Student"} or (role=="Student" and (u.tenant_id!=user.tenant_id or u.campus_id!=g.campus_id)) or (role=="Teacher" and g.campus_id not in campuses_of(db,u.id,user.tenant_id)):raise HTTPException(404,"Eligible account not found")
    db.add(AcademicAllocation(group_id=gid,user_id=u.id,tenant_id=user.tenant_id));log(db,user,"ACADEMIC_ALLOCATE",str(gid));commit(db);return {"ok":True}

@router.get("/groups/{gid}/students")
def students(gid:int,user:User=Depends(require_op("academic.roster.read")),db:Session=Depends(get_db)):
    g=group(db,user,gid)
    return [{"id":u.id,"name":u.name} for u in db.scalars(select(User).join(AcademicAllocation,AcademicAllocation.user_id==User.id).where(AcademicAllocation.group_id==gid,AcademicAllocation.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.campus_id==g.campus_id,User.role=="Student",User.is_active.is_(True))).all()]

@router.post("/groups/{gid}/attendance")
def attendance(gid:int,p:AttendanceIn,user:User=Depends(require_op("academic.attendance.mark")),db:Session=Depends(get_db),idempotency_key:str|None=Header(default=None,max_length=255)):
    import hashlib,json
    from .models import AttendanceSyncReceipt
    # Direct QR calls use the same function without FastAPI dependency resolution.
    if not isinstance(idempotency_key,str):idempotency_key=None
    g=group(db,user,gid)
    if not db.scalar(select(User.id).join(AcademicAllocation,AcademicAllocation.user_id==User.id).where(AcademicAllocation.group_id==gid,AcademicAllocation.tenant_id==user.tenant_id,User.id==p.student_id,User.tenant_id==user.tenant_id,User.campus_id==g.campus_id,User.role=="Student",User.is_active.is_(True)).limit(1)):raise HTTPException(404,"Student not enrolled")
    if p.day>date.today():raise HTTPException(422,"Future attendance not allowed")
    if idempotency_key and "expected_status" not in p.model_fields_set:raise HTTPException(422,"Attendance sync requires the last observed server status")
    fingerprint=hashlib.sha256(json.dumps({"group":gid,**p.model_dump(mode="json",exclude={"expected_revision"} if "expected_revision" not in p.model_fields_set else set())},sort_keys=True).encode()).hexdigest()
    # Serialize both online and offline attendance writers for this group.
    db.scalar(select(AcademicGroup).where(AcademicGroup.id==gid,AcademicGroup.tenant_id==user.tenant_id).with_for_update())
    if idempotency_key:
        receipt=db.scalar(select(AttendanceSyncReceipt).where(AttendanceSyncReceipt.tenant_id==user.tenant_id,AttendanceSyncReceipt.user_id==user.id,AttendanceSyncReceipt.request_key==idempotency_key))
        if receipt:
            if receipt.fingerprint!=fingerprint:raise HTTPException(409,"Attendance request key was already used for different data")
            return json.loads(receipt.response_json)
    day=p.day.isoformat()
    from .models import StudentLeave
    approved_leave=db.scalar(select(StudentLeave.id).where(StudentLeave.tenant_id==user.tenant_id,StudentLeave.student_id==p.student_id,StudentLeave.status=="Approved",StudentLeave.start_day<=day,StudentLeave.end_day>=day).limit(1))
    status="Excused" if approved_leave else p.status
    row=db.scalar(select(AttendanceEntry).where(AttendanceEntry.tenant_id==user.tenant_id,AttendanceEntry.group_id==gid,AttendanceEntry.student_id==p.student_id,AttendanceEntry.day==day))
    if "expected_status" in p.model_fields_set and (row.status if row else None)!=p.expected_status:raise HTTPException(409,"Attendance changed on the server. Review the latest record before submitting again")
    if "expected_revision" in p.model_fields_set and (row.revision if row else None)!=p.expected_revision:raise HTTPException(409,"Attendance revision changed; review the latest record")
    if row:
        if "expected_status" in p.model_fields_set or "expected_revision" in p.model_fields_set:
            from sqlalchemy import update
            changed=db.execute(update(AttendanceEntry).where(AttendanceEntry.id==row.id,AttendanceEntry.status==row.status,AttendanceEntry.revision==row.revision).values(status=status,revision=AttendanceEntry.revision+1))
            if changed.rowcount!=1:raise HTTPException(409,"Attendance changed during synchronization")
        else:
            from sqlalchemy import update
            db.execute(update(AttendanceEntry).where(AttendanceEntry.id==row.id).values(status=status,revision=AttendanceEntry.revision+1))
    else:db.add(AttendanceEntry(tenant_id=user.tenant_id,group_id=gid,student_id=p.student_id,day=day,status=status))
    result={"ok":True,"status":status,"approved_leave":bool(approved_leave)}
    if idempotency_key:db.add(AttendanceSyncReceipt(tenant_id=user.tenant_id,user_id=user.id,request_key=idempotency_key,fingerprint=fingerprint,response_json=json.dumps(result)))
    log(db,user,"ATTENDANCE_SAVE",str(gid))
    try:commit(db)
    except HTTPException as error:
        # A concurrent identical request may have committed first on SQLite.
        if error.status_code==409 and idempotency_key:
            receipt=db.scalar(select(AttendanceSyncReceipt).where(AttendanceSyncReceipt.tenant_id==user.tenant_id,AttendanceSyncReceipt.user_id==user.id,AttendanceSyncReceipt.request_key==idempotency_key))
            if receipt and receipt.fingerprint==fingerprint:return json.loads(receipt.response_json)
        raise
    return result

@router.get("/groups/{gid}/attendance")
def read_attendance(gid:int,user:User=Depends(require_op("academic.attendance.read")),db:Session=Depends(get_db),student_id:int|None=None,day:date|None=None):
    group(db,user,gid)
    st=select(AttendanceEntry).where(AttendanceEntry.tenant_id==user.tenant_id,AttendanceEntry.group_id==gid)
    if user.role=="Student":st=st.where(AttendanceEntry.student_id==user.id)
    elif user.role=="Parent / Guardian":
        st=st.where(AttendanceEntry.student_id.in_(select(ParentStudentLink.student_user_id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.parent_user_id==user.id,ParentStudentLink.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True))))
    if student_id is not None:st=st.where(AttendanceEntry.student_id==student_id)
    if day is not None:st=st.where(AttendanceEntry.day==day.isoformat())
    return [{"student_id":a.student_id,"day":a.day,"status":a.status,"revision":a.revision} for a in db.scalars(st.order_by(AttendanceEntry.day.desc(),AttendanceEntry.student_id,AttendanceEntry.id).limit(500)).all()]

from .models import AcademicItem

class ItemIn(BaseModel):
    kind:Literal["Timetable","Homework","Assignments","Exams"]
    title:str=Field(min_length=1,max_length=180)
    subject:str=Field(min_length=1,max_length=100)
    day:date
    details:str=Field(default="",max_length=4000)

@router.post("/groups/{gid}/items",status_code=201)
def create_item(gid:int,p:ItemIn,user:User=Depends(require_op("academic.items.create")),db:Session=Depends(get_db)):
    group(db,user,gid)
    from .permissions import ensure, ITEM_KIND_PAGES
    ensure(db,user,*[(page,"create") for page in ITEM_KIND_PAGES[p.kind]])
    row=AcademicItem(tenant_id=user.tenant_id,group_id=gid,author_id=user.id,**p.model_dump(exclude={"day"}),day=p.day.isoformat())
    db.add(row);log(db,user,"ACADEMIC_ITEM_CREATE",str(gid));commit(db)
    return {"id":row.id}

@router.get("/groups/{gid}/items")
def read_items(gid:int,kind:Literal["Timetable","Homework","Assignments","Exams"],user:User=Depends(require_op("academic.read")),db:Session=Depends(get_db)):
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
def submit(gid:int,iid:int,p:SubmissionIn,user:User=Depends(require_op("academic.submit")),db:Session=Depends(get_db)):
    item=academic_item(db,user,gid,iid)
    if item.kind not in {"Homework","Assignments"}:raise HTTPException(422,"Not a submission activity")
    if date.today().isoformat()>item.day:raise HTTPException(422,"Submission deadline passed")
    db.add(AcademicSubmission(tenant_id=user.tenant_id,item_id=iid,student_id=user.id,answer=p.answer))
    log(db,user,"ACADEMIC_SUBMIT",str(iid));commit(db);return {"ok":True}

@router.put("/groups/{gid}/items/{iid}/grade")
def grade(gid:int,iid:int,p:GradeIn,user:User=Depends(require_op("academic.grade")),db:Session=Depends(get_db)):
    item=academic_item(db,user,gid,iid)
    if item.kind not in {"Homework","Assignments","Exams"}:raise HTTPException(422,"Not a graded activity")
    if p.student_id not in {s["id"] for s in students(gid,user,db)}:raise HTTPException(404,"Student not enrolled")
    row=db.scalar(select(AcademicSubmission).where(AcademicSubmission.tenant_id==user.tenant_id,AcademicSubmission.item_id==iid,AcademicSubmission.student_id==p.student_id))
    if not row:
        if item.kind!="Exams":raise HTTPException(404,"Submission not found")
        row=AcademicSubmission(tenant_id=user.tenant_id,item_id=iid,student_id=p.student_id);db.add(row)
    if row.published:raise HTTPException(409,"Published grade cannot be changed")
    if row.id is None:
        row.marks=p.marks;row.feedback=p.feedback
    else:
        changed=db.execute(update(AcademicSubmission).where(AcademicSubmission.id==row.id,AcademicSubmission.published.is_(False)).values(marks=p.marks,feedback=p.feedback))
        if changed.rowcount!=1:raise HTTPException(409,"Published grade cannot be changed")
    log(db,user,"ACADEMIC_GRADE",str(iid));commit(db);return {"ok":True}

@router.post("/groups/{gid}/items/{iid}/publish")
def publish(gid:int,iid:int,user:User=Depends(require_op("academic.publish")),db:Session=Depends(get_db)):
    item=academic_item(db,user,gid,iid)
    if item.kind not in {"Homework","Assignments","Exams"}:raise HTTPException(422,"Not a graded activity")
    changed=db.execute(update(AcademicSubmission).where(AcademicSubmission.tenant_id==user.tenant_id,AcademicSubmission.item_id==iid,AcademicSubmission.marks.is_not(None),AcademicSubmission.published.is_(False)).values(published=True))
    log(db,user,"ACADEMIC_PUBLISH",str(iid));commit(db);return {"published":changed.rowcount}

@router.get("/groups/{gid}/items/{iid}/submissions")
def submissions(gid:int,iid:int,user:User=Depends(require_op("academic.read")),db:Session=Depends(get_db)):
    academic_item(db,user,gid,iid)
    st=select(AcademicSubmission).where(AcademicSubmission.tenant_id==user.tenant_id,AcademicSubmission.item_id==iid)
    staff=user.role in {"Institution Admin","Teacher"}
    if user.role=="Student":st=st.where(AcademicSubmission.student_id==user.id)
    elif user.role=="Parent / Guardian":st=st.where(AcademicSubmission.student_id.in_(select(ParentStudentLink.student_user_id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.parent_user_id==user.id,ParentStudentLink.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True))))
    return [{"student_id":x.student_id,"answer":x.answer,"marks":x.marks if staff or x.published else None,"feedback":x.feedback if staff or x.published else "","published":x.published} for x in db.scalars(st.limit(500)).all()]

@router.get("/groups/{gid}/results")
def results(gid:int,user:User=Depends(require_op("academic.read")),db:Session=Depends(get_db)):
    group(db,user,gid)
    st=select(AcademicSubmission,AcademicItem).join(AcademicItem,AcademicItem.id==AcademicSubmission.item_id).where(AcademicItem.group_id==gid,AcademicItem.tenant_id==user.tenant_id,AcademicSubmission.tenant_id==user.tenant_id,AcademicSubmission.published.is_(True))
    if user.role=="Student":st=st.where(AcademicSubmission.student_id==user.id)
    elif user.role=="Parent / Guardian":
        st=st.where(AcademicSubmission.student_id.in_(select(ParentStudentLink.student_user_id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.parent_user_id==user.id,ParentStudentLink.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True))))
    return [{"student_id":r.student_id,"title":i.title,"subject":i.subject,"kind":i.kind,"day":i.day,"marks":r.marks,"feedback":r.feedback} for r,i in db.execute(st.order_by(AcademicItem.day.desc(),AcademicItem.id.desc(),AcademicSubmission.student_id).limit(500)).all()]

from .models import StudentLeave, AcademicSubject, AcademicCourse, AdmissionApplication, TimetableSlot
from sqlalchemy import update, or_
from datetime import time

class MasterIn(BaseModel):
    code:str=Field(min_length=1,max_length=80)
    name:str=Field(min_length=1,max_length=180)
class CourseIn(MasterIn):
    semesters:int=Field(ge=1,le=20)
@router.get("/subjects")
def subjects(user:User=Depends(require_op("academic.masters.read")),db:Session=Depends(get_db)):
    return [{"id":x.id,"code":x.code,"name":x.name} for x in db.scalars(select(AcademicSubject).where(AcademicSubject.tenant_id==user.tenant_id)).all()]
@router.post("/subjects",status_code=201)
def add_subject(p:MasterIn,user:User=Depends(require_op("academic.masters.manage")),db:Session=Depends(get_db)):
    x=AcademicSubject(tenant_id=user.tenant_id,**p.model_dump());db.add(x);log(db,user,"SUBJECT_CREATE",p.code);commit(db);return {"id":x.id}
@router.put("/subjects/{sid}")
def edit_subject(sid:int,p:MasterIn,user:User=Depends(require_op("academic.masters.manage")),db:Session=Depends(get_db)):
    x=db.scalar(select(AcademicSubject).where(AcademicSubject.id==sid,AcademicSubject.tenant_id==user.tenant_id))
    if not x:raise HTTPException(404,"Subject not found")
    x.code=p.code;x.name=p.name;log(db,user,"SUBJECT_UPDATE",str(sid));commit(db);return {"ok":True}
@router.delete("/subjects/{sid}")
def delete_subject(sid:int,user:User=Depends(require_op("academic.masters.manage")),db:Session=Depends(get_db)):
    x=db.scalar(select(AcademicSubject).where(AcademicSubject.id==sid,AcademicSubject.tenant_id==user.tenant_id))
    if not x:raise HTTPException(404,"Subject not found")
    db.delete(x);log(db,user,"SUBJECT_DELETE",str(sid))
    try:db.commit()
    except IntegrityError:db.rollback();raise HTTPException(409,"Subject is in use")
    return {"ok":True}
@router.get("/courses")
def courses(user:User=Depends(require_op("academic.masters.read")),db:Session=Depends(get_db)):
    return [{"id":x.id,"code":x.code,"name":x.name,"semesters":x.semesters} for x in db.scalars(select(AcademicCourse).where(AcademicCourse.tenant_id==user.tenant_id)).all()]
@router.post("/courses",status_code=201)
def add_course(p:CourseIn,user:User=Depends(require_op("academic.masters.manage")),db:Session=Depends(get_db)):
    x=AcademicCourse(tenant_id=user.tenant_id,**p.model_dump());db.add(x);log(db,user,"COURSE_CREATE",p.code);commit(db);return {"id":x.id}
@router.put("/courses/{cid}")
def edit_course(cid:int,p:CourseIn,user:User=Depends(require_op("academic.masters.manage")),db:Session=Depends(get_db)):
    x=db.scalar(select(AcademicCourse).where(AcademicCourse.id==cid,AcademicCourse.tenant_id==user.tenant_id))
    if not x:raise HTTPException(404,"Course not found")
    used=db.scalar(select(SemesterSubject.semester).where(SemesterSubject.tenant_id==user.tenant_id,SemesterSubject.course_id==cid).order_by(SemesterSubject.semester.desc()).limit(1))
    if used and p.semesters<used:raise HTTPException(409,"Course has subjects in a later semester")
    x.code=p.code;x.name=p.name;x.semesters=p.semesters;log(db,user,"COURSE_UPDATE",str(cid));commit(db);return {"ok":True}
@router.delete("/courses/{cid}")
def delete_course(cid:int,user:User=Depends(require_op("academic.masters.manage")),db:Session=Depends(get_db)):
    x=db.scalar(select(AcademicCourse).where(AcademicCourse.id==cid,AcademicCourse.tenant_id==user.tenant_id))
    if not x:raise HTTPException(404,"Course not found")
    db.delete(x);log(db,user,"COURSE_DELETE",str(cid))
    try:db.commit()
    except IntegrityError:db.rollback();raise HTTPException(409,"Course is in use")
    return {"ok":True}

class AdmissionIn(BaseModel):
    name:str=Field(min_length=1,max_length=180)
    email:str=Field(min_length=3,max_length=180)
    group_id:int
class DecisionIn(BaseModel):
    status:Literal["Approved","Rejected"]
@router.get("/admissions")
def admissions(user:User=Depends(require_op("admissions.read")),db:Session=Depends(get_db)):
    return [{"id":x.id,"name":x.name,"email":x.email,"group_id":x.group_id,"status":x.status} for x in db.scalars(select(AdmissionApplication).where(AdmissionApplication.tenant_id==user.tenant_id).order_by(AdmissionApplication.id.desc()).limit(500)).all()]
@router.post("/admissions",status_code=201)
def admission(p:AdmissionIn,user:User=Depends(require_op("admissions.create")),db:Session=Depends(get_db)):
    group(db,user,p.group_id)
    if "@" not in p.email:raise HTTPException(422,"Invalid email")
    x=AdmissionApplication(tenant_id=user.tenant_id,**p.model_dump());db.add(x);log(db,user,"ADMISSION_CREATE",p.email);commit(db);return {"id":x.id}
@router.put("/admissions/{aid}")
def decide_admission(aid:int,p:DecisionIn,user:User=Depends(require_op("admissions.decide")),db:Session=Depends(get_db)):
    result=db.execute(update(AdmissionApplication).where(AdmissionApplication.id==aid,AdmissionApplication.tenant_id==user.tenant_id,AdmissionApplication.status=="Pending").values(status=p.status))
    if result.rowcount!=1:raise HTTPException(404,"Pending application not found")
    log(db,user,"ADMISSION_DECISION",str(aid));commit(db);return {"ok":True}

class LeaveIn(BaseModel):
    student_id:int
    start_day:date
    end_day:date
    reason:str=Field(min_length=1,max_length=2000)
def linked_students(user):
    return select(ParentStudentLink.student_user_id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.parent_user_id==user.id,ParentStudentLink.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True))
@router.get("/student-leave")
def student_leave(user:User=Depends(require_op("student_leave.read")),db:Session=Depends(get_db)):
    st=select(StudentLeave).where(StudentLeave.tenant_id==user.tenant_id)
    if user.role=="Parent / Guardian":st=st.where(StudentLeave.parent_id==user.id,StudentLeave.student_id.in_(linked_students(user)))
    return [{"id":x.id,"student_id":x.student_id,"start_day":x.start_day,"end_day":x.end_day,"reason":x.reason,"status":x.status} for x in db.scalars(st.order_by(StudentLeave.id.desc()).limit(500)).all()]
@router.post("/student-leave",status_code=201)
def request_student_leave(p:LeaveIn,user:User=Depends(require_op("student_leave.request")),db:Session=Depends(get_db)):
    if not db.scalar(linked_students(user).where(ParentStudentLink.student_user_id==p.student_id).limit(1)):raise HTTPException(404,"Student not linked")
    if p.end_day<p.start_day or p.start_day<date.today():raise HTTPException(422,"Invalid leave dates")
    x=StudentLeave(tenant_id=user.tenant_id,parent_id=user.id,student_id=p.student_id,start_day=p.start_day.isoformat(),end_day=p.end_day.isoformat(),reason=p.reason);db.add(x);log(db,user,"STUDENT_LEAVE_REQUEST",str(p.student_id));commit(db);return {"id":x.id}
@router.put("/student-leave/{lid}")
def decide_student_leave(lid:int,p:DecisionIn,user:User=Depends(require_op("student_leave.decide")),db:Session=Depends(get_db)):
    result=db.execute(update(StudentLeave).where(StudentLeave.id==lid,StudentLeave.tenant_id==user.tenant_id,StudentLeave.status=="Pending").values(status=p.status))
    if result.rowcount!=1:raise HTTPException(404,"Pending request not found")
    log(db,user,"STUDENT_LEAVE_DECISION",str(lid));commit(db);return {"ok":True}

class SlotIn(BaseModel):
    subject_id:int
    teacher_id:int
    day:int=Field(ge=1,le=7)
    start_time:time
    end_time:time
@router.get("/groups/{gid}/slots")
def slots(gid:int,user:User=Depends(require_op("academic.read")),db:Session=Depends(get_db)):
    group(db,user,gid)
    return [{"id":x.id,"subject_id":x.subject_id,"teacher_id":x.teacher_id,"day":x.day,"start_time":x.start_time,"end_time":x.end_time} for x in db.scalars(select(TimetableSlot).where(TimetableSlot.tenant_id==user.tenant_id,TimetableSlot.group_id==gid).order_by(TimetableSlot.day,TimetableSlot.start_time)).all()]
@router.post("/groups/{gid}/slots",status_code=201)
def add_slot(gid:int,p:SlotIn,user:User=Depends(require_op("academic.timetable.manage")),db:Session=Depends(get_db)):
    g=group(db,user,gid)
    if p.start_time.tzinfo or p.end_time.tzinfo or p.start_time.second or p.end_time.second or p.start_time.microsecond or p.end_time.microsecond or p.start_time>=p.end_time:raise HTTPException(422,"Invalid period")
    if not db.scalar(select(AcademicSubject).where(AcademicSubject.id==p.subject_id,AcademicSubject.tenant_id==user.tenant_id)):raise HTTPException(404,"Subject not found")
    from .tenancy import tenant_role_of, campuses_of
    allocated=db.scalar(select(AcademicAllocation.id).where(AcademicAllocation.user_id==p.teacher_id,AcademicAllocation.group_id==gid,AcademicAllocation.tenant_id==user.tenant_id))
    if not allocated or tenant_role_of(db,p.teacher_id,user.tenant_id)!="Teacher" or g.campus_id not in campuses_of(db,p.teacher_id,user.tenant_id):raise HTTPException(404,"Teacher not allocated")
    # Serialize timetable writers per tenant in PostgreSQL until transaction commit.
    if db.get_bind().dialect.name=="postgresql":
        from sqlalchemy import text
        db.execute(text("SELECT pg_advisory_xact_lock(74129, :tenant)"),{"tenant":user.tenant_id})
    start=p.start_time.strftime("%H:%M");end=p.end_time.strftime("%H:%M")
    if db.scalar(select(TimetableSlot).where(TimetableSlot.tenant_id==user.tenant_id,TimetableSlot.day==p.day,or_(TimetableSlot.group_id==gid,TimetableSlot.teacher_id==p.teacher_id),TimetableSlot.start_time<end,TimetableSlot.end_time>start)):raise HTTPException(409,"Timetable conflict")
    x=TimetableSlot(tenant_id=user.tenant_id,group_id=gid,subject_id=p.subject_id,teacher_id=p.teacher_id,day=p.day,start_time=start,end_time=end);db.add(x);log(db,user,"TIMETABLE_CREATE",str(gid));commit(db);return {"id":x.id}

@router.put("/groups/{gid}/slots/{slot_id}")
def edit_slot(gid:int,slot_id:int,p:SlotIn,user:User=Depends(require_op("academic.timetable.manage")),db:Session=Depends(get_db)):
    g=group(db,user,gid);x=db.scalar(select(TimetableSlot).where(TimetableSlot.id==slot_id,TimetableSlot.group_id==gid,TimetableSlot.tenant_id==user.tenant_id))
    if not x:raise HTTPException(404,"Timetable slot not found")
    if p.start_time.tzinfo or p.end_time.tzinfo or p.start_time.second or p.end_time.second or p.start_time.microsecond or p.end_time.microsecond or p.start_time>=p.end_time:raise HTTPException(422,"Invalid period")
    if not db.scalar(select(AcademicSubject.id).where(AcademicSubject.id==p.subject_id,AcademicSubject.tenant_id==user.tenant_id)):raise HTTPException(404,"Subject not found")
    allocated=db.scalar(select(AcademicAllocation.id).where(AcademicAllocation.user_id==p.teacher_id,AcademicAllocation.group_id==gid,AcademicAllocation.tenant_id==user.tenant_id))
    from .tenancy import tenant_role_of, campuses_of
    if not allocated or tenant_role_of(db,p.teacher_id,user.tenant_id)!="Teacher" or g.campus_id not in campuses_of(db,p.teacher_id,user.tenant_id):raise HTTPException(404,"Teacher not allocated")
    if db.get_bind().dialect.name=="postgresql":
        from sqlalchemy import text
        db.execute(text("SELECT pg_advisory_xact_lock(74129, :tenant)"),{"tenant":user.tenant_id})
        db.refresh(x)
    start=p.start_time.strftime("%H:%M");end=p.end_time.strftime("%H:%M")
    conflict=db.scalar(select(TimetableSlot.id).where(TimetableSlot.id!=slot_id,TimetableSlot.tenant_id==user.tenant_id,TimetableSlot.day==p.day,or_(TimetableSlot.group_id==gid,TimetableSlot.teacher_id==p.teacher_id),TimetableSlot.start_time<end,TimetableSlot.end_time>start))
    if conflict:raise HTTPException(409,"Timetable conflict")
    for key,value in {**p.model_dump(exclude={"start_time","end_time"}),"start_time":start,"end_time":end}.items():setattr(x,key,value)
    log(db,user,"TIMETABLE_UPDATE",str(slot_id));commit(db);return {"ok":True}

@router.delete("/groups/{gid}/slots/{slot_id}")
def delete_slot(gid:int,slot_id:int,user:User=Depends(require_op("academic.timetable.manage")),db:Session=Depends(get_db)):
    group(db,user,gid);x=db.scalar(select(TimetableSlot).where(TimetableSlot.id==slot_id,TimetableSlot.group_id==gid,TimetableSlot.tenant_id==user.tenant_id))
    if not x:raise HTTPException(404,"Timetable slot not found")
    db.delete(x);log(db,user,"TIMETABLE_DELETE",str(slot_id));commit(db);return {"ok":True}

def report_summary(rows,bands=None):
    total=sum(r["marks"] for r in rows)
    maximum=100*len(rows)
    percentage=round(total*100/maximum,2) if maximum else None
    scale=bands or [(90,"A+"),(80,"A"),(70,"B"),(60,"C"),(50,"D"),(0,"E")]
    grade=None if percentage is None else next((label for cutoff,label in scale if percentage>=cutoff),scale[-1][1])
    return {"total":total,"maximum":maximum,"percentage":percentage,"grade":grade}

@router.get("/groups/{gid}/report-cards")
def report_cards(gid:int,user:User=Depends(require_op("academic.reports.read")),db:Session=Depends(get_db),term_id:int|None=None):
    from .models import Institution,AcademicTerm,GradingBand
    g=group(db,user,gid)
    st=select(User).join(AcademicAllocation,AcademicAllocation.user_id==User.id).where(AcademicAllocation.group_id==gid,AcademicAllocation.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.campus_id==g.campus_id,User.role=="Student",User.is_active.is_(True))
    if user.role=="Student":st=st.where(User.id==user.id)
    elif user.role=="Parent / Guardian":st=st.where(User.id.in_(linked_students(user)))
    institution=db.get(Institution,user.tenant_id)
    term=None
    if term_id is not None:
        term=db.scalar(select(AcademicTerm).where(AcademicTerm.id==term_id,AcademicTerm.tenant_id==user.tenant_id))
        if not term:raise HTTPException(404,"Academic term not found")
    bands=[(x.minimum_percent,x.label) for x in db.scalars(select(GradingBand).where(GradingBand.tenant_id==user.tenant_id).order_by(GradingBand.minimum_percent.desc())).all()]
    cards=[]
    for student in db.scalars(st.order_by(User.name,User.id)).unique().all():
        entries_q=select(AcademicSubmission,AcademicItem).join(AcademicItem,AcademicItem.id==AcademicSubmission.item_id).where(AcademicSubmission.tenant_id==user.tenant_id,AcademicSubmission.student_id==student.id,AcademicSubmission.published.is_(True),AcademicSubmission.marks.is_not(None),AcademicItem.tenant_id==user.tenant_id,AcademicItem.group_id==gid,AcademicItem.kind=="Exams")
        if term is not None:
            entries_q=entries_q.where(AcademicItem.day>=term.start_day,AcademicItem.day<=term.end_day)
        entries=db.execute(entries_q.order_by(AcademicItem.subject,AcademicItem.day,AcademicItem.id)).all()
        rows=[{"subject":i.subject,"exam":i.title,"day":i.day,"marks":r.marks,"feedback":r.feedback} for r,i in entries]
        if rows:cards.append({"student_id":student.id,"student_name":student.name,"institution":institution.name if institution else "GAINT Academy","group":g.name,"academic_year":g.academic_year,"term":term.name if term else "All terms","rows":rows,**report_summary(rows,bands)})
    return cards

from .models import SemesterSubject
from .security import hash_password

class SemesterSubjectIn(BaseModel):
    course_id:int
    semester:int=Field(ge=1)
    subject_id:int

@router.get("/semester-subjects")
def semester_subjects(user:User=Depends(require_op("academic.masters.read")),db:Session=Depends(get_db)):
    return [{"id":x.id,"course_id":x.course_id,"semester":x.semester,"subject_id":x.subject_id} for x in db.scalars(select(SemesterSubject).where(SemesterSubject.tenant_id==user.tenant_id)).all()]

@router.post("/semester-subjects",status_code=201)
def assign_subject(p:SemesterSubjectIn,user:User=Depends(require_op("academic.masters.manage")),db:Session=Depends(get_db)):
    course=db.scalar(select(AcademicCourse).where(AcademicCourse.id==p.course_id,AcademicCourse.tenant_id==user.tenant_id))
    subject=db.scalar(select(AcademicSubject).where(AcademicSubject.id==p.subject_id,AcademicSubject.tenant_id==user.tenant_id))
    if not course or not subject:raise HTTPException(404,"Course or subject not found")
    if p.semester>course.semesters:raise HTTPException(422,"Semester exceeds course duration")
    x=SemesterSubject(tenant_id=user.tenant_id,**p.model_dump());db.add(x);log(db,user,"SEMESTER_SUBJECT_ASSIGN",str(p.course_id));commit(db);return {"id":x.id}

@router.delete("/semester-subjects/{allocation_id}")
def remove_semester_subject(allocation_id:int,user:User=Depends(require_op("academic.masters.manage")),db:Session=Depends(get_db)):
    x=db.scalar(select(SemesterSubject).where(SemesterSubject.id==allocation_id,SemesterSubject.tenant_id==user.tenant_id))
    if not x:raise HTTPException(404,"Semester subject not found")
    db.delete(x);log(db,user,"SEMESTER_SUBJECT_REMOVE",str(allocation_id));commit(db);return {"ok":True}

from .models import CourseEnrollment,TeacherSubjectAllocation,AcademicTerm,GradingBand

class CourseEnrollmentIn(BaseModel):
    student_id:int
    course_id:int
    semester:int=Field(ge=1)

@router.get("/course-enrollments")
def course_enrollments(user:User=Depends(require_op("academic.masters.read")),db:Session=Depends(get_db)):
    q=select(CourseEnrollment).where(CourseEnrollment.tenant_id==user.tenant_id)
    if user.role=="Student":q=q.where(CourseEnrollment.student_id==user.id)
    elif user.role=="Parent / Guardian":q=q.where(CourseEnrollment.student_id.in_(linked_students(user)))
    elif user.role=="Teacher":
        q=q.where(CourseEnrollment.student_id.in_(select(AcademicAllocation.user_id).where(AcademicAllocation.tenant_id==user.tenant_id,AcademicAllocation.group_id.in_(select(AcademicAllocation.group_id).where(AcademicAllocation.tenant_id==user.tenant_id,AcademicAllocation.user_id==user.id)))))
    return [{"id":x.id,"student_id":x.student_id,"course_id":x.course_id,"semester":x.semester,"status":x.status} for x in db.scalars(q.order_by(CourseEnrollment.id.desc())).all()]

@router.post("/course-enrollments",status_code=201)
def create_course_enrollment(p:CourseEnrollmentIn,user:User=Depends(require_op("academic.groups.allocate")),db:Session=Depends(get_db)):
    student=db.scalar(select(User).where(User.id==p.student_id,User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True)))
    course=db.scalar(select(AcademicCourse).where(AcademicCourse.id==p.course_id,AcademicCourse.tenant_id==user.tenant_id))
    if not student or not course:raise HTTPException(404,"Student or course not found")
    if p.semester>course.semesters:raise HTTPException(422,"Semester exceeds course duration")
    row=CourseEnrollment(tenant_id=user.tenant_id,**p.model_dump());db.add(row);log(db,user,"COURSE_ENROLL",str(p.student_id));commit(db);return {"id":row.id}

@router.put("/course-enrollments/{enrollment_id}")
def update_course_enrollment(enrollment_id:int,p:CourseEnrollmentIn,user:User=Depends(require_op("academic.groups.allocate")),db:Session=Depends(get_db)):
    row=db.scalar(select(CourseEnrollment).where(CourseEnrollment.id==enrollment_id,CourseEnrollment.tenant_id==user.tenant_id))
    course=db.scalar(select(AcademicCourse).where(AcademicCourse.id==p.course_id,AcademicCourse.tenant_id==user.tenant_id))
    if not row or not course:raise HTTPException(404,"Enrollment or course not found")
    if p.semester>course.semesters:raise HTTPException(422,"Semester exceeds course duration")
    row.student_id=p.student_id;row.course_id=p.course_id;row.semester=p.semester;log(db,user,"COURSE_ENROLL_UPDATE",str(enrollment_id));commit(db);return {"ok":True}

class TeacherSubjectIn(BaseModel):
    group_id:int
    subject_id:int
    teacher_id:int

@router.get("/teacher-subjects")
def teacher_subjects(user:User=Depends(require_op("academic.masters.read")),db:Session=Depends(get_db)):
    q=select(TeacherSubjectAllocation).where(TeacherSubjectAllocation.tenant_id==user.tenant_id)
    if user.role=="Teacher":q=q.where(TeacherSubjectAllocation.teacher_id==user.id)
    return [{"id":x.id,"group_id":x.group_id,"subject_id":x.subject_id,"teacher_id":x.teacher_id} for x in db.scalars(q).all()]

@router.post("/teacher-subjects",status_code=201)
def assign_teacher_subject(p:TeacherSubjectIn,user:User=Depends(require_op("academic.groups.allocate")),db:Session=Depends(get_db)):
    g=group(db,user,p.group_id)
    subject=db.scalar(select(AcademicSubject.id).where(AcademicSubject.id==p.subject_id,AcademicSubject.tenant_id==user.tenant_id))
    teacher=db.scalar(select(User).where(User.id==p.teacher_id,User.tenant_id==user.tenant_id,User.role=="Teacher",User.is_active.is_(True)))
    member=db.scalar(select(AcademicAllocation.id).where(AcademicAllocation.group_id==g.id,AcademicAllocation.user_id==p.teacher_id,AcademicAllocation.tenant_id==user.tenant_id))
    if not subject or not teacher or not member:raise HTTPException(404,"Allocated teacher or subject not found")
    row=TeacherSubjectAllocation(tenant_id=user.tenant_id,**p.model_dump());db.add(row);log(db,user,"TEACHER_SUBJECT_ASSIGN",str(p.teacher_id));commit(db);return {"id":row.id}

@router.delete("/teacher-subjects/{allocation_id}")
def remove_teacher_subject(allocation_id:int,user:User=Depends(require_op("academic.groups.allocate")),db:Session=Depends(get_db)):
    row=db.scalar(select(TeacherSubjectAllocation).where(TeacherSubjectAllocation.id==allocation_id,TeacherSubjectAllocation.tenant_id==user.tenant_id))
    if not row:raise HTTPException(404,"Teacher subject allocation not found")
    db.delete(row);log(db,user,"TEACHER_SUBJECT_REMOVE",str(allocation_id));commit(db);return {"ok":True}

class TermIn(BaseModel):
    name:str=Field(min_length=1,max_length=80)
    start_day:date
    end_day:date

@router.get("/terms")
def terms(user:User=Depends(require_op("academic.masters.read")),db:Session=Depends(get_db)):
    return [{"id":x.id,"name":x.name,"start_day":x.start_day,"end_day":x.end_day} for x in db.scalars(select(AcademicTerm).where(AcademicTerm.tenant_id==user.tenant_id).order_by(AcademicTerm.start_day)).all()]

@router.post("/terms",status_code=201)
def add_term(p:TermIn,user:User=Depends(require_op("academic.masters.manage")),db:Session=Depends(get_db)):
    if p.end_day<p.start_day:raise HTTPException(422,"Invalid term dates")
    row=AcademicTerm(tenant_id=user.tenant_id,name=p.name,start_day=p.start_day.isoformat(),end_day=p.end_day.isoformat());db.add(row);log(db,user,"TERM_CREATE",p.name);commit(db);return {"id":row.id}

class GradingBandIn(BaseModel):
    label:str=Field(min_length=1,max_length=20)
    minimum_percent:float=Field(ge=0,le=100)

@router.get("/grading-bands")
def grading_bands(user:User=Depends(require_op("academic.masters.read")),db:Session=Depends(get_db)):
    return [{"id":x.id,"label":x.label,"minimum_percent":x.minimum_percent} for x in db.scalars(select(GradingBand).where(GradingBand.tenant_id==user.tenant_id).order_by(GradingBand.minimum_percent.desc())).all()]

@router.post("/grading-bands",status_code=201)
def add_grading_band(p:GradingBandIn,user:User=Depends(require_op("academic.masters.manage")),db:Session=Depends(get_db)):
    row=GradingBand(tenant_id=user.tenant_id,**p.model_dump());db.add(row);log(db,user,"GRADING_BAND_CREATE",p.label);commit(db);return {"id":row.id}

@router.delete("/grading-bands/{band_id}")
def remove_grading_band(band_id:int,user:User=Depends(require_op("academic.masters.manage")),db:Session=Depends(get_db)):
    row=db.scalar(select(GradingBand).where(GradingBand.id==band_id,GradingBand.tenant_id==user.tenant_id))
    if not row:raise HTTPException(404,"Grading band not found")
    db.delete(row);log(db,user,"GRADING_BAND_DELETE",str(band_id));commit(db);return {"ok":True}

class EnrollmentIn(BaseModel):
    password:str=Field(min_length=12,max_length=72)

@router.post("/admissions/{aid}/enroll",status_code=201)
def enroll_admission(aid:int,p:EnrollmentIn,user:User=Depends(require_op("admissions.decide")),db:Session=Depends(get_db)):
    if len(p.password.encode())>72:raise HTTPException(422,"Password exceeds 72 bytes")
    application=db.scalar(select(AdmissionApplication).where(AdmissionApplication.id==aid,AdmissionApplication.tenant_id==user.tenant_id).with_for_update())
    if not application or application.status!="Approved":raise HTTPException(409,"Approved application required")
    g=group(db,user,application.group_id)
    student=User(name=application.name,email=application.email.strip().lower(),role="Student",tenant_id=user.tenant_id,campus_id=g.campus_id,password_hash=hash_password(p.password),is_active=True)
    db.add(student)
    try:
        db.flush()
        db.add(AcademicAllocation(group_id=g.id,user_id=student.id,tenant_id=user.tenant_id))
        application.status="Enrolled"
        log(db,user,"ADMISSION_ENROLL",str(aid))
        commit(db)
    except IntegrityError:
        db.rollback();raise HTTPException(409,"Student email already exists")
    return {"student_id":student.id}

@router.get("/linked-students")
def leave_children(user:User=Depends(require_op("guardian.children")),db:Session=Depends(get_db)):
    return [{"id":x.id,"name":x.name} for x in db.scalars(select(User).where(User.id.in_(linked_students(user)))).all()]

@router.get("/groups/{gid}/report-cards/{student_id}/pdf")
def report_card_pdf(gid:int,student_id:int,user:User=Depends(require_op("academic.reports.read")),db:Session=Depends(get_db),term_id:int|None=None):
    from io import BytesIO
    from xml.sax.saxutils import escape
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib import colors
    from fastapi.responses import Response
    card=next((c for c in report_cards(gid,user,db,term_id=term_id) if c["student_id"]==student_id),None)
    if not card:raise HTTPException(404,"Published report card not found")
    buf=BytesIO()
    styles=getSampleStyleSheet()
    def p(value):return Paragraph(escape(str(value)),styles["BodyText"])
    rows=[[p(v) for v in ("Subject","Exam","Date","Marks / 100","Feedback")]]
    rows.extend([p(r[k]) for k in ("subject","exam","day","marks","feedback")] for r in card["rows"])
    table=Table(rows,colWidths=[90,100,65,65,150],repeatRows=1)
    table.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),colors.lightgrey),("GRID",(0,0),(-1,-1),0.4,colors.grey),("VALIGN",(0,0),(-1,-1),"TOP")]))
    story=[Paragraph(escape(card["institution"]),styles["Title"]),Paragraph("Academic report card",styles["Heading2"]),p(card["student_name"]+" | "+card["group"]+" | "+card["academic_year"]+" | "+card["term"]),Spacer(1,12),table,Spacer(1,12),p(f'Total: {card["total"]} / {card["maximum"]} | Percentage: {card["percentage"]}% | Grade: {card["grade"]}'),p("Published exams only; equal weighting.")]
    SimpleDocTemplate(buf).build(story)
    return Response(buf.getvalue(),media_type="application/pdf",headers={"Content-Disposition":f'attachment; filename="report-card-{student_id}.pdf"',"Cache-Control":"no-store"})


@router.get("/groups/{gid}/hall-ticket/pdf")
def hall_ticket_pdf(gid:int,user:User=Depends(require_op("academic.read")),db:Session=Depends(get_db)):
    from io import BytesIO
    from xml.sax.saxutils import escape
    from fastapi.responses import Response
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
    from reportlab.lib.styles import getSampleStyleSheet
    from .models import Institution
    if user.role!="Student" or not user.is_active:
        raise HTTPException(403,"Student access required")
    g=group(db,user,gid)
    exams=list(db.scalars(select(AcademicItem).where(AcademicItem.tenant_id==user.tenant_id,AcademicItem.group_id==gid,AcademicItem.kind=="Exams",AcademicItem.day>=date.today().isoformat()).order_by(AcademicItem.day,AcademicItem.id)))
    if not exams:raise HTTPException(404,"No upcoming examinations")
    institution=db.get(Institution,user.tenant_id)
    styles=getSampleStyleSheet()
    def p(value):return Paragraph(escape(str(value)),styles["BodyText"])
    story=[Paragraph(escape(institution.name if institution else "GAINT Academy"),styles["Title"]),Paragraph("Examination hall ticket",styles["Heading2"]),p(f"Student: {user.name} | ID: {user.id}"),p(f"Group: {g.name} | Academic year: {g.academic_year}"),Spacer(1,12)]
    for exam in exams:
        story.extend([p(f"{exam.day} | {exam.subject} | {exam.title}"),p(exam.details),Spacer(1,8)])
    buf=BytesIO()
    SimpleDocTemplate(buf).build(story)
    return Response(buf.getvalue(),media_type="application/pdf",headers={"Content-Disposition":f'attachment; filename="hall-ticket-{gid}.pdf"',"Cache-Control":"no-store"})
