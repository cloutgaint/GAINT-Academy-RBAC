from datetime import date, datetime, timedelta
from typing import Literal
from base64 import b64decode
from binascii import Error
from io import BytesIO
from xml.sax.saxutils import escape
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from .database import get_db
from .models import User, Audit, StaffLeave
from .hr_models import HRMaster, Employee, StaffAttendance, LeaveAllowance, Salary, Payroll, EmployeeDocument, Candidate, Evaluation
from .permissions import require_op, allowed

router=APIRouter(prefix="/api/v1/hr")
read=require_op("hr.read")
write=require_op("hr.write")
approve=require_op("hr.approve")

def scoped(db,u,model):
    return select(model).where(model.tenant_id==u.tenant_id)
def find(db,u,model,id,lock=False):
    q=scoped(db,u,model).where(model.id==id)
    row=db.scalar(q.with_for_update() if lock else q)
    if row is None:raise HTTPException(404,"Record not found")
    return row
def serialize(row):
    return {c.name:getattr(row,c.name) for c in row.__table__.columns if c.name not in {"tenant_id","content"}}
def save(db,u,row,action):
    db.add(row)
    try:
        db.flush()
        db.add(Audit(tenant_id=u.tenant_id,actor=u.email,action=action,resource=f"{row.__tablename__}:{row.id}",details=""))
        db.commit()
    except IntegrityError:
        db.rollback();raise HTTPException(409,"Duplicate or conflicting record")
    return serialize(row)
def employee(db,u,id):
    return find(db,u,Employee,id)
def check_month(value):
    try:
        if datetime.strptime(value,"%Y-%m").strftime("%Y-%m")!=value:raise ValueError()
    except ValueError:raise HTTPException(422,"Invalid month")
def check_time(value):
    try:
        if datetime.strptime(value,"%H:%M").strftime("%H:%M")!=value:raise ValueError()
    except ValueError:raise HTTPException(422,"Invalid time")
class MasterIn(BaseModel):
    kind:Literal["Department","Designation","Shift"]
    code:str=Field(min_length=1,max_length=40)
    name:str=Field(min_length=1,max_length=120)
    start_time:str=""
    end_time:str=""
@router.post("/masters",status_code=201)
def master(p:MasterIn,u=Depends(write),db=Depends(get_db)):
    if p.kind=="Shift":
        check_time(p.start_time);check_time(p.end_time)
        if p.start_time==p.end_time:raise HTTPException(422,"Invalid shift")
    elif p.start_time or p.end_time:raise HTTPException(422,"Times only apply to shifts")
    return save(db,u,HRMaster(tenant_id=u.tenant_id,**p.model_dump()),"HR_MASTER_CREATE")
class EmployeeIn(BaseModel):
    user_id:int
    code:str=Field(min_length=1,max_length=40)
    department_id:int
    designation_id:int
    shift_id:int
    joined:date
    active:bool=True
def validate_employee(db,u,p):
    account=db.scalar(scoped(db,u,User).where(User.id==p.user_id,User.role.in_(["Teacher","HR","Accounts","Campus Admin","Institution Admin","Auditor"]),User.is_active.is_(True)))
    if not account:raise HTTPException(404,"Active staff account not found")
    for id,kind in [(p.department_id,"Department"),(p.designation_id,"Designation"),(p.shift_id,"Shift")]:
        if find(db,u,HRMaster,id).kind!=kind:raise HTTPException(422,"Invalid master type")
    if p.joined>date.today():raise HTTPException(422,"Future joining date")
@router.post("/employees",status_code=201)
def create_employee(p:EmployeeIn,u=Depends(write),db=Depends(get_db)):
    validate_employee(db,u,p)
    return save(db,u,Employee(tenant_id=u.tenant_id,**p.model_dump(mode="json")),"HR_EMPLOYEE_CREATE")
@router.put("/employees/{id}")
def update_employee(id:int,p:EmployeeIn,u=Depends(write),db=Depends(get_db)):
    row=find(db,u,Employee,id,True);validate_employee(db,u,p)
    if row.user_id!=p.user_id:raise HTTPException(409,"Employee account cannot be reassigned")
    for k,v in p.model_dump(mode="json").items():setattr(row,k,v)
    return save(db,u,row,"HR_EMPLOYEE_UPDATE")
class AttendanceIn(BaseModel):
    employee_id:int
    day:date
    status:Literal["Present","Absent","Leave","Holiday"]
    check_in:str=""
    check_out:str=""
@router.post("/attendance",status_code=201)
def attendance(p:AttendanceIn,u=Depends(write),db=Depends(get_db)):
    e=employee(db,u,p.employee_id)
    if not e.active or p.day>date.today() or p.day.isoformat()<e.joined:raise HTTPException(422,"Invalid attendance date or employee")
    for t in (p.check_in,p.check_out):
        if t:check_time(t)
    if p.status!="Present" and (p.check_in or p.check_out):raise HTTPException(422,"Times require present status")
    row=db.scalar(scoped(db,u,StaffAttendance).where(StaffAttendance.employee_id==e.id,StaffAttendance.day==p.day.isoformat()).with_for_update())
    if row:
        for k,v in p.model_dump(mode="json").items():setattr(row,k,v)
    else:row=StaffAttendance(tenant_id=u.tenant_id,**p.model_dump(mode="json"))
    return save(db,u,row,"HR_ATTENDANCE")
class AllowanceIn(BaseModel):
    employee_id:int
    year:int=Field(ge=2000,le=2100)
    days:int=Field(ge=0,le=366)
def used_days(db,u,e,year):
    start=date(year,1,1);end=date(year,12,31)
    return sum((min(end,date.fromisoformat(x.end_day))-max(start,date.fromisoformat(x.start_day))).days+1 for x in db.scalars(scoped(db,u,StaffLeave).where(StaffLeave.user_id==e.user_id,StaffLeave.status=="Approved",StaffLeave.start_day<=end.isoformat(),StaffLeave.end_day>=start.isoformat())))
@router.post("/leave-allowances",status_code=201)
def allowance(p:AllowanceIn,u=Depends(write),db=Depends(get_db)):
    e=find(db,u,Employee,p.employee_id,True)
    if p.days<used_days(db,u,e,p.year):raise HTTPException(409,"Allowance below approved leave")
    row=db.scalar(scoped(db,u,LeaveAllowance).where(LeaveAllowance.employee_id==e.id,LeaveAllowance.year==p.year))
    if row:row.days=p.days
    else:row=LeaveAllowance(tenant_id=u.tenant_id,**p.model_dump())
    return save(db,u,row,"HR_LEAVE_ALLOWANCE")
class SalaryIn(BaseModel):
    employee_id:int
    effective_month:str
    basic_paise:int=Field(gt=0,le=100000000)
    allowance_paise:int=Field(ge=0,le=100000000)
    deduction_paise:int=Field(ge=0,le=100000000)
@router.post("/salaries",status_code=201)
def salary(p:SalaryIn,u=Depends(write),db=Depends(get_db)):
    employee(db,u,p.employee_id);check_month(p.effective_month)
    if p.deduction_paise>p.basic_paise+p.allowance_paise:raise HTTPException(422,"Negative net salary")
    return save(db,u,Salary(tenant_id=u.tenant_id,**p.model_dump()),"HR_SALARY_CREATE")
class PayrollIn(BaseModel):
    employee_id:int
    month:str
@router.post("/payroll",status_code=201)
def payroll(p:PayrollIn,u=Depends(write),db=Depends(get_db)):
    e=employee(db,u,p.employee_id);check_month(p.month)
    if not e.active or p.month<e.joined[:7] or p.month>date.today().strftime("%Y-%m"):raise HTTPException(422,"Invalid payroll period")
    s=db.scalar(scoped(db,u,Salary).where(Salary.employee_id==e.id,Salary.effective_month<=p.month).order_by(Salary.effective_month.desc()).limit(1))
    if not s:raise HTTPException(409,"Salary structure missing")
    return save(db,u,Payroll(tenant_id=u.tenant_id,**p.model_dump(),basic_paise=s.basic_paise,allowance_paise=s.allowance_paise,deduction_paise=s.deduction_paise,net_paise=s.basic_paise+s.allowance_paise-s.deduction_paise,created_by=u.id),"HR_PAYROLL_DRAFT")
class PayrollDecision(BaseModel):
    status:Literal["Approved","Paid"]
    reference:str=Field(default="",max_length=120)
@router.put("/payroll/{id}")
def payroll_decision(id:int,p:PayrollDecision,u=Depends(approve),db=Depends(get_db)):
    row=find(db,u,Payroll,id,True)
    if (row.status,p.status) not in {("Draft","Approved"),("Approved","Paid")}:raise HTTPException(409,"Invalid payroll transition")
    if p.status=="Approved" and row.created_by==u.id:raise HTTPException(403,"Independent approval required")
    if p.status=="Paid" and not p.reference.strip():raise HTTPException(422,"Verified transfer reference required")
    row.status=p.status;row.reference=p.reference.strip()
    return save(db,u,row,"HR_PAYROLL_"+p.status.upper())
@router.get("/payroll/{id}/payslip.pdf")
def payslip(id:int,u=Depends(read),db=Depends(get_db)):
    row=find(db,u,Payroll,id)
    if row.status=="Draft":raise HTTPException(409,"Payroll not approved")
    e=employee(db,u,row.employee_id);account=db.get(User,e.user_id)
    from reportlab.platypus import SimpleDocTemplate,Paragraph
    from reportlab.lib.styles import getSampleStyleSheet
    buf=BytesIO();style=getSampleStyleSheet()["BodyText"]
    lines=["GAINT Academy - Payslip",f"Employee: {account.name} ({e.code})",f"Month: {row.month}",f"Status: {row.status}"]+[f"{k}: INR {getattr(row,k+'_paise')/100:.2f}" for k in ("basic","allowance","deduction","net")]
    SimpleDocTemplate(buf).build([Paragraph(escape(x),style) for x in lines])
    return Response(buf.getvalue(),media_type="application/pdf",headers={"Cache-Control":"no-store","Content-Disposition":f'attachment; filename="payslip-{id}.pdf"'})
class DocumentIn(BaseModel):
    employee_id:int
    name:str=Field(min_length=1,max_length=120)
    content_base64:str=Field(max_length=7000000)
@router.post("/documents",status_code=201)
def document(p:DocumentIn,u=Depends(write),db=Depends(get_db)):
    employee(db,u,p.employee_id)
    try:content=b64decode(p.content_base64,validate=True)
    except (Error,ValueError):raise HTTPException(422,"Invalid document encoding")
    if not content.startswith(b"%PDF-") or len(content)>5*1024*1024:raise HTTPException(422,"PDF required, maximum 5 MB")
    return save(db,u,EmployeeDocument(tenant_id=u.tenant_id,employee_id=p.employee_id,name=p.name,content=content),"HR_DOCUMENT_UPLOAD")
@router.get("/documents/{id}/download")
def download(id:int,u=Depends(read),db=Depends(get_db)):
    row=find(db,u,EmployeeDocument,id)
    return Response(row.content,media_type="application/octet-stream",headers={"Content-Disposition":f'attachment; filename="employee-document-{id}.pdf"',"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"})
class CandidateIn(BaseModel):
    name:str=Field(min_length=1,max_length=120)
    email:str=Field(min_length=3,max_length=180)
    position:str=Field(min_length=1,max_length=120)
@router.post("/candidates",status_code=201)
def candidate(p:CandidateIn,u=Depends(write),db=Depends(get_db)):
    return save(db,u,Candidate(tenant_id=u.tenant_id,**p.model_dump()),"HR_CANDIDATE_CREATE")
class CandidateDecision(BaseModel):
    status:Literal["Interview","Offered","Hired","Rejected"]
@router.put("/candidates/{id}")
def candidate_decision(id:int,p:CandidateDecision,u=Depends(write),db=Depends(get_db)):
    row=find(db,u,Candidate,id,True)
    if (row.status,p.status) not in {("Applied","Interview"),("Interview","Offered"),("Offered","Hired"),("Applied","Rejected"),("Interview","Rejected"),("Offered","Rejected")}:raise HTTPException(409,"Invalid recruitment transition")
    row.status=p.status
    return save(db,u,row,"HR_CANDIDATE_UPDATE")
class EvaluationIn(BaseModel):
    employee_id:int
    period:str=Field(min_length=1,max_length=40)
    score:int=Field(ge=0,le=100)
    feedback:str=Field(min_length=1,max_length=2000)
@router.post("/evaluations",status_code=201)
def evaluation(p:EvaluationIn,u=Depends(write),db=Depends(get_db)):
    e=employee(db,u,p.employee_id)
    if e.user_id==u.id:raise HTTPException(403,"Self evaluation not allowed")
    return save(db,u,Evaluation(tenant_id=u.tenant_id,reviewer_id=u.id,**p.model_dump()),"HR_EVALUATION_CREATE")
MODELS={"masters":HRMaster,"employees":Employee,"attendance":StaffAttendance,"leave-allowances":LeaveAllowance,"salaries":Salary,"payroll":Payroll,"documents":EmployeeDocument,"candidates":Candidate,"evaluations":Evaluation}
@router.get("/staff-accounts")
def accounts(u=Depends(read),db=Depends(get_db)):
    return [{"id":x.id,"name":x.name,"email":x.email,"role":x.role} for x in db.scalars(scoped(db,u,User).where(User.role.in_(["Teacher","HR","Accounts","Campus Admin","Institution Admin","Auditor"]),User.is_active.is_(True)))]
@router.get("/reports")
def reports(u=Depends(read),db=Depends(get_db)):
    employees=list(db.scalars(scoped(db,u,Employee)))
    attendance=list(db.scalars(scoped(db,u,StaffAttendance).where(StaffAttendance.day==date.today().isoformat())))
    payroll=list(db.scalars(scoped(db,u,Payroll).where(Payroll.month==date.today().strftime("%Y-%m"))))
    return {"active_employees":sum(x.active for x in employees),"present_today":sum(x.status=="Present" for x in attendance),"absent_today":sum(x.status=="Absent" for x in attendance),"payroll_net_paise":sum(x.net_paise for x in payroll),"paid_paise":sum(x.net_paise for x in payroll if x.status=="Paid")}
@router.get("/{kind}")
def list_records(kind:str,u=Depends(read),db=Depends(get_db)):
    model=MODELS.get(kind)
    if not model:raise HTTPException(404,"Unknown HR module")
    rows=[]
    for x in db.scalars(scoped(db,u,model).order_by(model.id.desc()).limit(500)):
        row=serialize(x)
        if model is LeaveAllowance:
            row["used_days"]=used_days(db,u,employee(db,u,x.employee_id),x.year);row["remaining_days"]=x.days-row["used_days"]
        rows.append(row)
    return rows


def dashboard_data(db,u,pages):
    today=date.today()
    tenant=u.tenant_id
    cards=[]
    sections={}
    def visible(page):
        return page in pages and allowed(db,u,page,"view")
    def count(model,*conditions):
        return db.scalar(select(func.count()).select_from(model).where(model.tenant_id==tenant,*conditions)) or 0
    def card(label,value,hint,page):
        cards.append(dict(label=label,value=value,hint=hint,page=page))
    if visible("Staff"):
        active=count(Employee,Employee.active.is_(True))
        card("Active employees",active,"Registered employee profiles","Staff")
        card("Inactive employees",count(Employee,Employee.active.is_(False)),"Inactive profiles","Staff")
        q=select(HRMaster.name,func.count(Employee.id)).join(Employee,Employee.department_id==HRMaster.id).where(HRMaster.tenant_id==tenant,Employee.tenant_id==tenant,Employee.active.is_(True),HRMaster.kind=="Department").group_by(HRMaster.id,HRMaster.name).order_by(HRMaster.name)
        sections["departments"]=[{"name":name,"count":n} for name,n in db.execute(q)]
    if visible("Attendance"):
        statuses=["Present","Absent","Leave","Holiday"]
        def attendance_counts(day):
            q=select(StaffAttendance.status,func.count()).join(Employee,Employee.id==StaffAttendance.employee_id).where(StaffAttendance.tenant_id==tenant,Employee.tenant_id==tenant,Employee.active.is_(True),StaffAttendance.day==day.isoformat()).group_by(StaffAttendance.status)
            return dict(db.execute(q).all())
        counts=attendance_counts(today)
        total=count(Employee,Employee.active.is_(True),Employee.joined<=today.isoformat())
        card("Present today",counts.get("Present",0),"Marked present","Attendance")
        card("Absent today",counts.get("Absent",0),"Marked absent","Attendance")
        card("Attendance not marked",max(0,total-sum(counts.values())),"Active staff without today's record","Attendance")
        sections["attendance"]=[]
        for i in range(6,-1,-1):
            day=today-timedelta(days=i)
            daily=attendance_counts(day)
            sections["attendance"].append({"day":day.isoformat(),**{s:daily.get(s,0) for s in statuses}})
    if visible("Leave"):
        card("Pending leave",count(StaffLeave,StaffLeave.status=="Pending"),"Awaiting decision","Leave")
        card("On approved leave today",count(StaffLeave,StaffLeave.status=="Approved",StaffLeave.start_day<=today.isoformat(),StaffLeave.end_day>=today.isoformat()),"Approved calendar-day leave","Leave")
    if visible("Payroll"):
        month=today.strftime("%Y-%m")
        q=select(Payroll.status,func.count(),func.sum(Payroll.net_paise)).where(Payroll.tenant_id==tenant,Payroll.month==month).group_by(Payroll.status)
        payroll={s:{"count":n,"amount_paise":v or 0} for s,n,v in db.execute(q)}
        card("Payroll awaiting approval",payroll.get("Draft",{}).get("count",0),month,"Payroll")
        card("Approved unpaid payroll",payroll.get("Approved",{}).get("count",0),month,"Payroll")
        sections["payroll"]=[{"status":s,**payroll.get(s,{"count":0,"amount_paise":0})} for s in ("Draft","Approved","Paid")]
    if visible("Recruitment"):
        card("Active candidates",count(Candidate,Candidate.status.in_(["Applied","Interview","Offered"])),"Not yet hired or rejected","Recruitment")
        sections["recruitment"]=[{"status":s,"count":count(Candidate,Candidate.status==s)} for s in ("Applied","Interview","Offered","Hired","Rejected")]
    if visible("Documents"):
        card("Employee documents",count(EmployeeDocument),"Uploaded PDF records","Documents")
    if visible("Performance"):
        card("Performance evaluations",count(Evaluation),"Recorded reviews","Performance")
    return {"type":"hr","title":"HR dashboard","subtitle":"Live institution workforce, attendance, leave and payroll","cards":cards,"quick_actions":pages,"sections":sections,"as_of":today.isoformat()}
