"""Short-lived identity credentials and private document review."""
import hashlib,secrets,os
from datetime import datetime,timedelta,timezone,date
from io import BytesIO
from typing import Literal
from fastapi import APIRouter,Depends,HTTPException,UploadFile,File,Form,Query
from fastapi.responses import Response
from sqlalchemy import select,String,LargeBinary
from sqlalchemy.orm import Mapped,mapped_column
from pydantic import BaseModel,Field
from .database import Base,get_db
from .models import User,Audit
from .permissions import require_op
router=APIRouter(prefix="/api/v1/identity-documents")
def now():return datetime.now(timezone.utc).replace(tzinfo=None)
class Credential(Base):
    __tablename__="identity_credentials"
    digest:Mapped[str]=mapped_column(String(64),primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    campus_id:Mapped[int]
    user_id:Mapped[int]=mapped_column(index=True)
    expires:Mapped[datetime]
class Document(Base):
    __tablename__="identity_documents"
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    campus_id:Mapped[int]
    owner_id:Mapped[int]=mapped_column(index=True)
    mime:Mapped[str]=mapped_column(String(40))
    digest:Mapped[str]=mapped_column(String(64))
    content:Mapped[bytes]=mapped_column(LargeBinary)
    status:Mapped[str]=mapped_column(String(20),default="Pending")
    created_at:Mapped[datetime]=mapped_column(default=now)
class DocumentMetadata(Base):
    __tablename__='identity_document_metadata'
    document_id:Mapped[int]=mapped_column(primary_key=True)
    category:Mapped[str]=mapped_column(String(40))
    expires_on:Mapped[str|None]=mapped_column(String(10),nullable=True)
class DocumentRenewal(Base):
    __tablename__="identity_document_renewals"
    replacement_id:Mapped[int]=mapped_column(primary_key=True)
    previous_id:Mapped[int]=mapped_column(index=True)
def audit(db,u,action,resource):
    db.add(Audit(tenant_id=u.tenant_id,actor=u.email,action=action,resource=str(resource),details="Identity and documents"))
@router.post("/credential")
def issue(u=Depends(require_op("identity.self")),db=Depends(get_db)):
    from sqlalchemy import delete
    db.execute(delete(Credential).where(Credential.tenant_id==u.tenant_id,Credential.user_id==u.id))
    token=secrets.token_urlsafe(32)
    db.add(Credential(digest=hashlib.sha256(token.encode()).hexdigest(),tenant_id=u.tenant_id,campus_id=u.campus_id,user_id=u.id,expires=now()+timedelta(minutes=2)))
    audit(db,u,"IDENTITY_ISSUE",u.id);db.commit()
    from reportlab.graphics.barcode.qr import QrCodeWidget
    from reportlab.graphics.shapes import Drawing
    from reportlab.graphics import renderSVG
    qr=QrCodeWidget(token)
    x,y,x2,y2=qr.getBounds()
    drawing=Drawing(x2-x,y2-y);drawing.add(qr)
    return {"token":token,"expires_in":120,"qr_svg":renderSVG.drawToString(drawing),"name":u.name,"role":u.role,"user_id":u.id}
class Verify(BaseModel):
    token:str=Field(min_length=43,max_length=43)
@router.post("/verify")
def verify(p:Verify,u=Depends(require_op("identity.verify")),db=Depends(get_db)):
    c=db.get(Credential,hashlib.sha256(p.token.encode()).hexdigest())
    if not c or c.expires<=now() or c.tenant_id!=u.tenant_id or (u.role!="Institution Admin" and c.campus_id!=u.campus_id):raise HTTPException(404,"Credential unavailable")
    person=db.get(User,c.user_id)
    if not person or not person.is_active or person.tenant_id!=u.tenant_id or person.campus_id!=c.campus_id:raise HTTPException(404,"Credential unavailable")
    audit(db,u,"IDENTITY_VERIFY",person.id);db.commit()
    return {"id":person.id,"name":person.name,"role":person.role}
def scope(u):
    q=select(Document).where(Document.tenant_id==u.tenant_id)
    if u.role!="Institution Admin":q=q.where(Document.owner_id==u.id,Document.campus_id==u.campus_id)
    return q
def item(db,u,id):
    d=db.scalar(scope(u).where(Document.id==id))
    if not d:raise HTTPException(404,"Document unavailable")
    return d
def meta(d,db):
    m=db.get(DocumentMetadata,d.id)
    renewal=db.get(DocumentRenewal,d.id)
    expiry=date.fromisoformat(m.expires_on) if m and m.expires_on else None
    lifecycle="Expired" if expiry and expiry<date.today() else "Expiring" if expiry and expiry<=date.today()+timedelta(days=30) else "Current"
    return {"lifecycle":lifecycle,"previous_id":renewal.previous_id if renewal else None,"id":d.id,"owner_id":d.owner_id,"mime":d.mime,"status":d.status,"created_at":d.created_at,"category":m.category if m else "Other","expires_on":m.expires_on if m else None,"expired":bool(m and m.expires_on and m.expires_on<date.today().isoformat())}
@router.get("/documents")
def listing(u=Depends(require_op("documents.read")),db=Depends(get_db),offset:int=Query(0,ge=0),limit:int=Query(100,ge=1,le=100),category:Literal["Identity","Academic","Employment","Other","Certificate"]|None=None,status:Literal["Pending","Approved","Rejected","Revoked","Archived"]|None=None,reference:int|None=Query(None,ge=1),owner_id:int|None=Query(None,ge=1)):
    q=scope(u)
    if category=="Other":
        q=q.outerjoin(DocumentMetadata,DocumentMetadata.document_id==Document.id).where((DocumentMetadata.category=="Other") | (DocumentMetadata.document_id.is_(None)))
    elif category:
        q=q.join(DocumentMetadata,DocumentMetadata.document_id==Document.id).where(DocumentMetadata.category==category)
    if status:q=q.where(Document.status==status)
    if reference:q=q.where(Document.id==reference)
    if owner_id:q=q.where(Document.owner_id==owner_id)
    return [meta(d,db) for d in db.scalars(q.order_by(Document.id.desc()).offset(offset).limit(limit))]
@router.post("/documents",status_code=201)
async def upload(upload:UploadFile=File(...),category:Literal["Identity","Academic","Employment","Other"]=Form("Other"),expires_on:date|None=Form(None),previous_id:int|None=Form(None),u=Depends(require_op("documents.submit")),db=Depends(get_db)):
    data=await upload.read(5*1024*1024+1)
    if not data or len(data)>5*1024*1024:raise HTTPException(413,"Document size must be 1 byte to 5 MiB")
    if expires_on and expires_on<date.today():raise HTTPException(422,"Expiry is in the past")
    if not data.startswith(b"%PDF-"):
        try:
            from PIL import Image,ImageOps
            im=Image.open(BytesIO(data))
            if im.format not in {"JPEG","PNG"} or im.width*im.height>20000000:raise ValueError()
            im=ImageOps.exif_transpose(im).convert("RGB")
            im.thumbnail((2400,2400))
            out=BytesIO();im.save(out,format="PDF",resolution=150);data=out.getvalue()
            if len(data)>5*1024*1024:raise ValueError()
        except Exception:raise HTTPException(422,"Only valid PDF, JPEG or PNG documents accepted")
    try:
        from pypdf import PdfReader
        pdf=PdfReader(BytesIO(data),strict=True)
        if pdf.is_encrypted or not 1<=len(pdf.pages)<=100:raise ValueError()
    except Exception:raise HTTPException(422,"Invalid or encrypted PDF")
    if os.getenv("DOCUMENT_REQUIRE_CLAMAV","true").lower()=="true":
        import tempfile,subprocess
        try:
            with tempfile.NamedTemporaryFile() as f:
                f.write(data);f.flush()
                result=subprocess.run(["clamscan","--no-summary",f.name],capture_output=True,timeout=30)
            if result.returncode==1:raise HTTPException(422,"Unsafe document")
            if result.returncode!=0:raise HTTPException(503,"Document scanner unavailable")
        except (OSError,subprocess.TimeoutExpired):raise HTTPException(503,"Document scanner unavailable")
    if previous_id is not None:
        from sqlalchemy import update
        previous=item(db,u,previous_id)
        m=db.get(DocumentMetadata,previous_id)
        if previous.owner_id!=u.id or previous.status!="Approved" or not m or m.category!=category or not expires_on or (m.expires_on and expires_on.isoformat()<=m.expires_on):
            raise HTTPException(422,"Renewal requires an approved owned document and a later expiry")
        db.execute(update(Document).where(Document.id==previous_id).values(status=Document.status))
        db.refresh(previous)
        if previous.status!="Approved" or db.scalar(select(DocumentRenewal.replacement_id).join(Document,Document.id==DocumentRenewal.replacement_id).where(DocumentRenewal.previous_id==previous_id,Document.status=="Pending")):
            raise HTTPException(409,"Renewal already pending or document no longer active")
    d=Document(tenant_id=u.tenant_id,campus_id=u.campus_id,owner_id=u.id,mime="application/pdf",digest=hashlib.sha256(data).hexdigest(),content=data)
    db.add(d);db.flush();db.add(DocumentMetadata(document_id=d.id,category=category,expires_on=expires_on.isoformat() if expires_on else None));
    if previous_id is not None:db.add(DocumentRenewal(replacement_id=d.id,previous_id=previous_id))
    audit(db,u,"DOCUMENT_RENEW" if previous_id is not None else "DOCUMENT_UPLOAD",d.id);db.commit();return meta(d,db)
@router.get("/documents/{id}/download")
def download(id:int,u=Depends(require_op("documents.read")),db=Depends(get_db)):
    d=item(db,u,id)
    if hashlib.sha256(d.content).hexdigest()!=d.digest:raise HTTPException(409,"Document integrity check failed")
    audit(db,u,"DOCUMENT_DOWNLOAD",id);db.commit()
    return Response(d.content,media_type=d.mime,headers={"Content-Disposition":f'attachment; filename="document-{id}.pdf"',"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"})
class Decision(BaseModel):
    status:Literal["Approved","Rejected"]
@router.put("/documents/{id}/review")
def review(id:int,p:Decision,u=Depends(require_op("documents.review")),db=Depends(get_db)):
    d=db.scalar(scope(u).where(Document.id==id).with_for_update())
    if not d:raise HTTPException(404,"Document unavailable")
    if d.owner_id==u.id or d.status!="Pending":raise HTTPException(409,"Independent review of pending documents required")
    renewal=db.get(DocumentRenewal,id)
    if renewal and p.status=="Approved":
        from sqlalchemy import update
        changed=db.execute(update(Document).where(Document.id==renewal.previous_id,Document.tenant_id==d.tenant_id,Document.owner_id==d.owner_id,Document.status=="Approved").values(status="Archived"))
        if changed.rowcount!=1:raise HTTPException(409,"Previous document no longer active")
        audit(db,u,"DOCUMENT_ARCHIVE",renewal.previous_id)
    d.status=p.status;audit(db,u,"DOCUMENT_"+p.status.upper(),id);db.commit();return meta(d,db)
@router.delete("/documents/{id}")
def remove(id:int,u=Depends(require_op("documents.submit")),db=Depends(get_db)):
    d=db.scalar(scope(u).where(Document.id==id,Document.owner_id==u.id).with_for_update())
    if not d:raise HTTPException(404,"Document unavailable")
    if d.status in {"Approved","Revoked","Archived"}:raise HTTPException(409,"Issued documents require retention review")
    m=db.get(DocumentMetadata,d.id)
    if m:db.delete(m)
    renewal=db.get(DocumentRenewal,id)
    if renewal:db.delete(renewal)
    db.delete(d);audit(db,u,"DOCUMENT_DELETE",id);db.commit();return {"deleted":True}

class AttendanceScan(Verify):
    group_id:int
@router.post("/attendance")
def scan_attendance(p:AttendanceScan,u=Depends(require_op("academic.attendance.mark")),db=Depends(get_db)):
    from .academic import group,students,AttendanceEntry,AttendanceIn,attendance
    c=db.get(Credential,hashlib.sha256(p.token.encode()).hexdigest())
    if not c or c.expires<=now() or c.tenant_id!=u.tenant_id:raise HTTPException(404,"Credential unavailable")
    g=group(db,u,p.group_id)
    if c.campus_id!=g.campus_id or c.user_id not in {x["id"] for x in students(g.id,u,db)}:raise HTTPException(404,"Student not enrolled")
    day=date.today()
    existing=db.scalar(select(AttendanceEntry).where(AttendanceEntry.tenant_id==u.tenant_id,AttendanceEntry.group_id==g.id,AttendanceEntry.student_id==c.user_id,AttendanceEntry.day==day.isoformat()))
    if existing:return {"ok":True,"status":existing.status,"already_recorded":True}
    return attendance(g.id,AttendanceIn(student_id=c.user_id,day=day,status="Present"),u,db)


class CertificateIn(BaseModel):
    student_id: int
    title: str = Field(min_length=1,max_length=120)
    description: str = Field(default="",max_length=1000)
    template: Literal["Academic", "Achievement", "Participation", "Completion"] = "Academic"

@router.post("/certificates",status_code=201)
def issue_certificate(p:CertificateIn,u=Depends(require_op("documents.review")),db=Depends(get_db)):
    result = build_certificate(p,u,db)
    db.commit()
    return result

def build_certificate(p,u,db):
    if u.role!="Institution Admin":
        raise HTTPException(403,"Certificate issuance requires institution administrator")
    student=db.get(User,p.student_id)
    if not student or student.tenant_id!=u.tenant_id or student.role!="Student" or not student.is_active:
        raise HTTPException(404,"Student unavailable")
    from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer
    from reportlab.lib.styles import getSampleStyleSheet
    from xml.sax.saxutils import escape
    d=Document(tenant_id=u.tenant_id,campus_id=student.campus_id,owner_id=student.id,mime="application/pdf",digest="",content=b"",status="Approved")
    db.add(d);db.flush()
    out=BytesIO();styles=getSampleStyleSheet()
    from reportlab.graphics.barcode.qr import QrCodeWidget
    from reportlab.graphics.shapes import Drawing
    qr=QrCodeWidget(f"gaintacademy:certificate:{d.id}")
    x,y,x2,y2=qr.getBounds()
    drawing=Drawing(100,100,transform=[100/(x2-x),0,0,100/(y2-y),0,0])
    drawing.add(qr)
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4, landscape
    palette={"Academic":"#234E85","Achievement":"#946C19","Participation":"#13776D","Completion":"#65449A"}
    accent=colors.HexColor(palette[p.template])
    styles["Title"].textColor=accent
    styles["Heading1"].textColor=accent
    def frame(canvas,doc):
        width,height=doc.pagesize
        canvas.saveState()
        canvas.setStrokeColor(accent);canvas.setLineWidth(3)
        canvas.rect(24,24,width-48,height-48)
        canvas.setLineWidth(0.8);canvas.rect(32,32,width-64,height-64)
        canvas.restoreState()
    SimpleDocTemplate(out,pagesize=landscape(A4),topMargin=42,bottomMargin=42).build([Paragraph("GAINT Academy",styles["Title"]),Spacer(1,24),Paragraph(escape(p.title),styles["Title"]),Paragraph(p.template+" certificate",styles["Heading2"]),Spacer(1,24),Paragraph(escape(student.name),styles["Heading1"]),Paragraph(escape(p.description),styles["BodyText"]),Spacer(1,24),Paragraph(f"Certificate reference: {d.id} | Issued: {now().date()}",styles["BodyText"]),Spacer(1,12),drawing,Paragraph("Scan in GAINT Academy to verify",styles["BodyText"])],onFirstPage=frame,onLaterPages=frame)
    d.content=out.getvalue();d.digest=hashlib.sha256(d.content).hexdigest()
    db.add(DocumentMetadata(document_id=d.id,category="Certificate",expires_on=None))
    audit(db,u,"CERTIFICATE_ISSUE",d.id);db.flush()
    return meta(d,db)

@router.get("/certificates/{id}/verify")
def verify_certificate(id:int,u=Depends(require_op("documents.read")),db=Depends(get_db)):
    d=item(db,u,id)
    m=db.get(DocumentMetadata,d.id)
    if not m or m.category!="Certificate":
        raise HTTPException(404,"Certificate unavailable")
    valid=d.status=="Approved" and secrets.compare_digest(hashlib.sha256(d.content).hexdigest(),d.digest)
    audit(db,u,"CERTIFICATE_VERIFY",id);db.commit()
    return {"id":id,"valid":valid,"status":d.status,"issued_at":d.created_at}


class CertificateRevocation(BaseModel):
    reason: str = Field(min_length=3,max_length=500)

@router.put("/certificates/{id}/revoke")
def revoke_certificate(id:int,p:CertificateRevocation,u=Depends(require_op("documents.review")),db=Depends(get_db)):
    if u.role!="Institution Admin":
        raise HTTPException(403,"Certificate revocation requires institution administrator")
    from sqlalchemy import update
    d=db.scalar(scope(u).where(Document.id==id))
    m=db.get(DocumentMetadata,id)
    if not d or not m or m.category!="Certificate":
        raise HTTPException(404,"Certificate unavailable")
    changed=db.execute(update(Document).where(Document.id==id,Document.tenant_id==u.tenant_id,Document.status=="Approved").values(status="Revoked"))
    if changed.rowcount!=1:
        raise HTTPException(409,"Only approved certificates can be revoked")
    db.add(Audit(tenant_id=u.tenant_id,actor=u.email,action="CERTIFICATE_REVOKE",resource=str(id),details=p.reason))
    db.commit()
    return {"id":id,"status":"Revoked","valid":False}


class BulkCertificateIn(BaseModel):
    student_ids: list[int] = Field(min_length=1,max_length=50)
    title: str = Field(min_length=1,max_length=120)
    description: str = Field(default="",max_length=1000)
    template: Literal["Academic","Achievement","Participation","Completion"] = "Academic"

@router.post("/certificates/bulk",status_code=201)
def bulk_certificates(p:BulkCertificateIn,u=Depends(require_op("documents.review")),db=Depends(get_db)):
    if u.role!="Institution Admin":
        raise HTTPException(403,"Certificate issuance requires institution administrator")
    if len(set(p.student_ids))!=len(p.student_ids):
        raise HTTPException(422,"Duplicate student IDs")
    try:
        rows=[build_certificate(CertificateIn(student_id=student_id,title=p.title,description=p.description,template=p.template),u,db) for student_id in p.student_ids]
        db.commit()
    except Exception:
        db.rollback()
        raise
    return {"count":len(rows),"certificates":rows}


class CertificateDownloadIn(BaseModel):
    ids: list[int] = Field(min_length=1,max_length=50)

@router.post("/certificates/download")
def download_certificates(p:CertificateDownloadIn,u=Depends(require_op("documents.read")),db=Depends(get_db)):
    from zipfile import ZipFile, ZIP_DEFLATED
    if len(set(p.ids))!=len(p.ids):
        raise HTTPException(422,"Duplicate certificate references")
    out=BytesIO()
    with ZipFile(out,"w",ZIP_DEFLATED) as archive:
        for id in p.ids:
            d=item(db,u,id)
            m=db.get(DocumentMetadata,id)
            if not m or m.category!="Certificate" or d.status!="Approved":
                raise HTTPException(404,"Active certificate unavailable")
            if not secrets.compare_digest(hashlib.sha256(d.content).hexdigest(),d.digest):
                raise HTTPException(409,"Certificate integrity check failed")
            archive.writestr(f"certificate-{id}.pdf",d.content)
            audit(db,u,"CERTIFICATE_DOWNLOAD",id)
    db.commit()
    return Response(out.getvalue(),media_type="application/zip",headers={"Content-Disposition":'attachment; filename="certificates.zip"',"Cache-Control":"private, no-store"})


@router.get("/documents/{id}/history")
def document_history(id:int,u=Depends(require_op("documents.read")),db=Depends(get_db)):
    current=item(db,u,id)
    seen={current.id}
    while True:
        link=db.get(DocumentRenewal,current.id)
        if not link or link.previous_id in seen:break
        current=item(db,u,link.previous_id)
        seen.add(current.id)
    pending=[current.id]
    visited=set()
    rows=[]
    while pending:
        reference=pending.pop()
        if reference in visited:continue
        if len(visited)>=500:raise HTTPException(409,"Document history exceeds supported limit")
        d=item(db,u,reference)
        visited.add(reference)
        rows.append(meta(d,db))
        pending.extend(db.scalars(select(DocumentRenewal.replacement_id).where(DocumentRenewal.previous_id==reference)))
    return sorted(rows,key=lambda row:row["id"],reverse=True)

@router.get("/expiry-reminders")
def expiry_reminders(u=Depends(require_op("documents.read")),db=Depends(get_db),days:int=Query(30,ge=1,le=90),offset:int=Query(0,ge=0)):
    cutoff=(date.today()+timedelta(days=days)).isoformat()
    q=scope(u).join(DocumentMetadata,DocumentMetadata.document_id==Document.id).where(Document.status=="Approved",DocumentMetadata.expires_on.is_not(None),DocumentMetadata.expires_on<=cutoff)
    return [meta(d,db) for d in db.scalars(q.order_by(DocumentMetadata.expires_on,Document.id).offset(offset).limit(100))]


class DocumentPolicy(Base):
    __tablename__="identity_document_policies"
    tenant_id:Mapped[int]=mapped_column(primary_key=True)
    reminder_days:Mapped[int]=mapped_column(default=30)
    retention_days:Mapped[int]=mapped_column(default=365)

class DocumentReminder(Base):
    __tablename__="identity_document_reminders"
    document_id:Mapped[int]=mapped_column(primary_key=True)
    expiry:Mapped[str]=mapped_column(String(10),primary_key=True)
    stage:Mapped[str]=mapped_column(String(12),primary_key=True)

class PolicyIn(BaseModel):
    reminder_days:int=Field(default=30,ge=1,le=90)
    retention_days:int=Field(default=365,ge=30,le=3650)

@router.get("/policy")
def document_policy(u=Depends(require_op("documents.review")),db=Depends(get_db)):
    if u.role!="Institution Admin":raise HTTPException(403,"Administrator required")
    p=db.get(DocumentPolicy,u.tenant_id)
    return {"reminder_days":p.reminder_days,"retention_days":p.retention_days} if p else PolicyIn().model_dump()

@router.put("/policy")
def update_document_policy(p:PolicyIn,u=Depends(require_op("documents.review")),db=Depends(get_db)):
    if u.role!="Institution Admin":raise HTTPException(403,"Administrator required")
    db.merge(DocumentPolicy(tenant_id=u.tenant_id,**p.model_dump()))
    audit(db,u,"DOCUMENT_POLICY_UPDATE",u.tenant_id)
    db.commit()
    return p.model_dump()

def queue_expiry_notifications(db):
    from .communication import Message,Delivery,Preference
    from sqlalchemy.exc import IntegrityError
    today=date.today()
    q=select(Document,DocumentMetadata).join(DocumentMetadata,DocumentMetadata.document_id==Document.id).where(Document.status=="Approved",DocumentMetadata.expires_on.is_not(None),DocumentMetadata.expires_on<=(today+timedelta(days=90)).isoformat())
    for d,m in db.execute(q).yield_per(100):
        policy=db.get(DocumentPolicy,d.tenant_id)
        expiry=date.fromisoformat(m.expires_on)
        if expiry>today+timedelta(days=policy.reminder_days if policy else 30):continue
        stage="expired" if expiry<today else "expiring"
        if db.get(DocumentReminder,(d.id,m.expires_on,stage)):continue
        owner=db.get(User,d.owner_id)
        if not owner or not owner.is_active or owner.tenant_id!=d.tenant_id:continue
        try:
            with db.begin_nested():
                db.add(DocumentReminder(document_id=d.id,expiry=m.expires_on,stage=stage));db.flush()
                msg=Message(tenant_id=d.tenant_id,sender_id=owner.id,title="Document expiry reminder",body=f"Document {d.id} is {stage}. Please review your documents.",due=now())
                db.add(msg);db.flush()
                db.add(Delivery(tenant_id=d.tenant_id,message_id=msg.id,user_id=owner.id,channel="app",status="Pending"))
                pref=db.scalar(select(Preference).where(Preference.tenant_id==d.tenant_id,Preference.user_id==owner.id))
                for channel in ("email","push"):
                    if pref and getattr(pref,channel):db.add(Delivery(tenant_id=d.tenant_id,message_id=msg.id,user_id=owner.id,channel=channel,status="Pending"))
                db.flush()
        except IntegrityError:continue
    db.commit()
