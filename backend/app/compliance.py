from datetime import date
from hashlib import sha256
from base64 import b64decode
from binascii import Error
from io import BytesIO
import json
from typing import Literal
from xml.sax.saxutils import escape
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import String, Text, LargeBinary, ForeignKey, select, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base, get_db
from .models import Audit
from .permissions import require_op, ensure, allowed

class Control(Base):
    __tablename__="compliance_controls"
    __table_args__=(UniqueConstraint("tenant_id","code"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    code:Mapped[str]=mapped_column(String(40))
    title:Mapped[str]=mapped_column(String(180))
    framework:Mapped[str]=mapped_column(String(120))
    requirement:Mapped[str]=mapped_column(Text)
    status:Mapped[str]=mapped_column(String(30),default="Pending")

class Evidence(Base):
    __tablename__="compliance_evidence"
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    control_id:Mapped[int]=mapped_column(ForeignKey("compliance_controls.id"))
    name:Mapped[str]=mapped_column(String(180))
    content:Mapped[bytes]=mapped_column(LargeBinary)
    digest:Mapped[str]=mapped_column(String(64))
    uploaded_by:Mapped[int]
    status:Mapped[str]=mapped_column(String(20),default="Pending")
    review:Mapped[str]=mapped_column(Text,default="")

class Finding(Base):
    __tablename__="compliance_findings"
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    control_id:Mapped[int]=mapped_column(ForeignKey("compliance_controls.id"))
    title:Mapped[str]=mapped_column(String(180))
    description:Mapped[str]=mapped_column(Text)
    likelihood:Mapped[int]
    impact:Mapped[int]
    owner:Mapped[str]=mapped_column(String(180))
    due:Mapped[str]=mapped_column(String(10))
    corrective_action:Mapped[str]=mapped_column(Text)
    status:Mapped[str]=mapped_column(String(20),default="Open")
    created_by:Mapped[int]
    resolution:Mapped[str]=mapped_column(Text,default="")

class AuditSeal(Base):
    __tablename__="compliance_audit_seals"
    __table_args__=(UniqueConstraint("tenant_id","audit_id"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    audit_id:Mapped[int]
    digest:Mapped[str]=mapped_column(String(64))

router=APIRouter(prefix="/api/v1/compliance")
read=require_op("compliance.read")
write=require_op("compliance.manage")
export=require_op("compliance.export")
def rows(db,u,m):
    return select(m).where(m.tenant_id==u.tenant_id)
def get(db,u,m,id):
    x=db.scalar(rows(db,u,m).where(m.id==id).with_for_update())
    if not x:raise HTTPException(404,"Record not found")
    return x
def data(x):
    return {c.name:getattr(x,c.name) for c in x.__table__.columns if c.name not in {"content","tenant_id"}}
def save(db,u,x,action):
    from sqlalchemy.exc import IntegrityError
    db.add(x)
    try:
        db.flush()
        db.add(Audit(tenant_id=u.tenant_id,actor=u.email,action=action,resource=f"{x.__tablename__}:{x.id}",details=""))
        db.commit()
    except IntegrityError:
        db.rollback();raise HTTPException(409,"Conflicting record")
    return data(x)
class ControlIn(BaseModel):
    code:str=Field(min_length=1,max_length=40)
    title:str=Field(min_length=1,max_length=180)
    framework:str=Field(min_length=1,max_length=120)
    requirement:str=Field(min_length=1,max_length=4000)
@router.post("/controls",status_code=201)
def create_control(p:ControlIn,u=Depends(write),db=Depends(get_db)):
    return save(db,u,Control(tenant_id=u.tenant_id,**p.model_dump()),"CONTROL_CREATE")
class EvidenceIn(BaseModel):
    control_id:int
    name:str=Field(min_length=1,max_length=180)
    content_base64:str=Field(max_length=7000000)
@router.post("/evidence",status_code=201)
def upload(p:EvidenceIn,u=Depends(write),db=Depends(get_db)):
    get(db,u,Control,p.control_id)
    try:b=b64decode(p.content_base64,validate=True)
    except (Error,ValueError):raise HTTPException(422,"Invalid encoding")
    if not b.startswith(b"%PDF-") or len(b)>5*1024*1024:raise HTTPException(422,"PDF up to 5 MB required")
    scan_evidence(b)
    return save(db,u,Evidence(tenant_id=u.tenant_id,control_id=p.control_id,name=p.name,content=b,digest=sha256(b).hexdigest(),uploaded_by=u.id),"EVIDENCE_UPLOAD")
class ReviewIn(BaseModel):
    status:Literal["Verified","Rejected"]
    review:str=Field(min_length=1,max_length=2000)
@router.put("/evidence/{id}")
def review(id:int,p:ReviewIn,u=Depends(write),db=Depends(get_db)):
    x=get(db,u,Evidence,id)
    if x.uploaded_by==u.id:raise HTTPException(403,"Independent reviewer required")
    if x.status!="Pending":raise HTTPException(409,"Already reviewed")
    if sha256(x.content).hexdigest()!=x.digest:raise HTTPException(409,"Evidence integrity failure")
    x.status=p.status;x.review=p.review
    return save(db,u,x,"EVIDENCE_REVIEW")
@router.get("/evidence/{id}/download")
def download(id:int,u=Depends(read),db=Depends(get_db)):
    ensure(db,u,("Audit","view"),("Evidence","view"))
    x=get(db,u,Evidence,id)
    if sha256(x.content).hexdigest()!=x.digest:raise HTTPException(409,"Evidence integrity failure")
    return Response(x.content,media_type="application/octet-stream",headers={"Content-Disposition":f'attachment; filename="evidence-{id}.pdf"',"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"})
class FindingIn(BaseModel):
    control_id:int
    title:str=Field(min_length=1,max_length=180)
    description:str=Field(min_length=1,max_length=4000)
    likelihood:int=Field(ge=1,le=5)
    impact:int=Field(ge=1,le=5)
    owner:str=Field(min_length=1,max_length=180)
    due:date
    corrective_action:str=Field(min_length=1,max_length=4000)
@router.post("/findings",status_code=201)
def finding(p:FindingIn,u=Depends(write),db=Depends(get_db)):
    c=get(db,u,Control,p.control_id);c.status="Noncompliant"
    return save(db,u,Finding(tenant_id=u.tenant_id,created_by=u.id,**p.model_dump(mode="json")),"FINDING_CREATE")
class Resolution(BaseModel):
    status:Literal["In progress","Resolved","Closed"]
    resolution:str=Field(min_length=1,max_length=4000)
@router.put("/findings/{id}")
def resolve(id:int,p:Resolution,u=Depends(write),db=Depends(get_db)):
    x=get(db,u,Finding,id)
    if (x.status,p.status) not in {("Open","In progress"),("In progress","Resolved"),("Resolved","Closed")}:raise HTTPException(409,"Invalid transition")
    if p.status=="Closed" and x.created_by==u.id:raise HTTPException(403,"Independent closure required")
    x.status=p.status;x.resolution=p.resolution
    return save(db,u,x,"FINDING_"+p.status.upper())
class ControlStatus(BaseModel):
    status:Literal["Pending","Noncompliant","Compliant"]
@router.put("/controls/{id}")
def control_status(id:int,p:ControlStatus,u=Depends(write),db=Depends(get_db)):
    x=get(db,u,Control,id)
    if p.status=="Compliant":
        if not db.scalar(rows(db,u,Evidence).where(Evidence.control_id==id,Evidence.status=="Verified").limit(1)):raise HTTPException(409,"Verified evidence required")
        if db.scalar(rows(db,u,Finding).where(Finding.control_id==id,Finding.status!="Closed").limit(1)):raise HTTPException(409,"Open findings remain")
    x.status=p.status
    return save(db,u,x,"CONTROL_STATUS")
def audit_digest(previous,x):
    payload=json.dumps([previous,x.id,x.tenant_id,x.actor,x.action,x.resource,x.details,x.created_at.isoformat()],ensure_ascii=False,separators=(",",":"))
    return sha256(payload.encode()).hexdigest()
def integrity(db,u,seal=False):
    events=list(db.scalars(rows(db,u,Audit).order_by(Audit.id)))
    seals={x.audit_id:x.digest for x in db.scalars(rows(db,u,AuditSeal))}
    previous="0"*64;bad=[];unsealed=[];seen=set()
    for x in events:
        previous=audit_digest(previous,x);seen.add(x.id)
        if x.id in seals:
            if seals[x.id]!=previous:bad.append(x.id)
        else:unsealed.append((x.id,previous))
    bad.extend(sorted(set(seals)-seen))
    if seal and not bad:
        for id,digest in unsealed:db.add(AuditSeal(tenant_id=u.tenant_id,audit_id=id,digest=digest))
        db.commit()
    return {"valid":not bad,"mismatched_ids":bad,"sealed":len(seals)+(len(unsealed) if seal and not bad else 0),"unsealed":0 if seal and not bad else len(unsealed),"head":previous}
@router.get("/integrity")
def verify(u=Depends(read),db=Depends(get_db)):
    ensure(db,u,("Audit","view"),("Audit Trail","view"))
    return integrity(db,u)
@router.post("/integrity/seal")
def seal(u=Depends(write),db=Depends(get_db)):
    if db.bind.dialect.name=="postgresql":db.execute(text("SELECT pg_advisory_xact_lock(74135,:tenant)"),{"tenant":u.tenant_id})
    return integrity(db,u,True)
@router.get("/report.pdf")
def report(u=Depends(export),db=Depends(get_db)):
    from reportlab.platypus import SimpleDocTemplate,Paragraph
    from reportlab.lib.styles import getSampleStyleSheet
    buf=BytesIO();style=getSampleStyleSheet()["BodyText"]
    lines=["GAINT Academy - Internal compliance report",f"Date: {date.today()}","Internal assessment; not a certification."]
    if u.role=="Auditor":
        for page in ("Compliance","Exception Reports"):ensure(db,u,(page,"view"))
    for x in db.scalars(rows(db,u,Control).order_by(Control.id)):lines.append(f"{x.code} | {x.framework} | {x.title} | {x.status}")
    for x in db.scalars(rows(db,u,Finding).order_by(Finding.id)):lines.append(f"Finding {x.id}: {x.title} | Risk {x.likelihood*x.impact}/25 | {x.status} | Owner {x.owner} | Due {x.due} | Action: {x.corrective_action}")
    SimpleDocTemplate(buf).build([Paragraph(escape(s),style) for s in lines])
    return Response(buf.getvalue(),media_type="application/pdf",headers={"Cache-Control":"no-store","Content-Disposition":"attachment; filename=compliance-report.pdf"})
@router.get("/{kind}")
def listing(kind:str,u=Depends(read),db=Depends(get_db)):
    page={"controls":"Compliance","evidence":"Evidence","findings":"Exception Reports"}.get(kind)
    if page:ensure(db,u,("Audit","view"),(page,"view"))
    m={"controls":Control,"evidence":Evidence,"findings":Finding}.get(kind)
    if not m:raise HTTPException(404,"Unknown module")
    return [data(x) for x in db.scalars(rows(db,u,m).order_by(m.id.desc()).limit(500))]


def dashboard_data(db,u,pages):
    from sqlalchemy import func
    from .permissions import allowed
    cards=[]
    def add(page,label,model,*filters):
        if page in pages and allowed(db,u,page,"view"):
            n=db.scalar(select(func.count()).select_from(model).where(model.tenant_id==u.tenant_id,*filters))
            cards.append({"page":page,"label":label,"value":n,"hint":"Institution records"})
    add("Audit Trail","Audit events",Audit)
    add("Compliance","Compliance controls",Control)
    add("Compliance","Compliant controls",Control,Control.status=="Compliant")
    add("Compliance","Noncompliant controls",Control,Control.status=="Noncompliant")
    add("Evidence","Pending evidence",Evidence,Evidence.status=="Pending")
    add("Evidence","Verified evidence",Evidence,Evidence.status=="Verified")
    add("Exception Reports","Open findings",Finding,Finding.status!="Closed")
    add("Exception Reports","High risk findings",Finding,Finding.status!="Closed",Finding.likelihood*Finding.impact>=15)
    add("Exception Reports","Overdue findings",Finding,Finding.status!="Closed",Finding.due<date.today().isoformat())
    return {"title":"Auditor dashboard","subtitle":"Live compliance and audit metrics","cards":cards,"quick_actions":pages,"type":"auditor"}


def scan_evidence(content):
    """Optional local ClamAV integration; fail closed when explicitly required."""
    import os, subprocess, tempfile
    from pypdf import PdfReader
    try:
        pdf=PdfReader(BytesIO(content),strict=True)
        if pdf.is_encrypted or not len(pdf.pages):raise ValueError("Encrypted or empty")
    except Exception:
        raise HTTPException(422,"Invalid, encrypted or empty PDF")
    if os.getenv("COMPLIANCE_REQUIRE_CLAMAV","").lower()!="true":return
    try:
        with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
            f.write(content);f.flush()
            result=subprocess.run(["clamscan","--no-summary",f.name],capture_output=True,timeout=30)
    except (OSError,subprocess.TimeoutExpired):
        raise HTTPException(503,"Evidence scanner unavailable")
    if result.returncode==1:raise HTTPException(422,"Evidence rejected by malware scanner")
    if result.returncode!=0:raise HTTPException(503,"Evidence scanner failed")
