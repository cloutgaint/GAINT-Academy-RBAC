"""Short-lived identity credentials and private document review."""
import hashlib,secrets,os
from datetime import datetime,timedelta,timezone
from io import BytesIO
from typing import Literal
from fastapi import APIRouter,Depends,HTTPException,UploadFile,File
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
def audit(db,u,action,resource):
    db.add(Audit(tenant_id=u.tenant_id,actor=u.email,action=action,resource=str(resource),details="Identity and documents"))
@router.post("/credential")
def issue(u=Depends(require_op("identity.self")),db=Depends(get_db)):
    from sqlalchemy import delete
    db.execute(delete(Credential).where(Credential.tenant_id==u.tenant_id,Credential.user_id==u.id))
    token=secrets.token_urlsafe(32)
    db.add(Credential(digest=hashlib.sha256(token.encode()).hexdigest(),tenant_id=u.tenant_id,campus_id=u.campus_id,user_id=u.id,expires=now()+timedelta(minutes=2)))
    audit(db,u,"IDENTITY_ISSUE",u.id);db.commit()
    return {"token":token,"expires_in":120}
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
def meta(d):return {"id":d.id,"owner_id":d.owner_id,"mime":d.mime,"status":d.status,"created_at":d.created_at}
@router.get("/documents")
def listing(u=Depends(require_op("documents.read")),db=Depends(get_db)):
    return [meta(d) for d in db.scalars(scope(u).order_by(Document.id.desc()).limit(100))]
@router.post("/documents",status_code=201)
async def upload(upload:UploadFile=File(...),u=Depends(require_op("documents.submit")),db=Depends(get_db)):
    data=await upload.read(5*1024*1024+1)
    if not data or len(data)>5*1024*1024:raise HTTPException(413,"Document size must be 1 byte to 5 MiB")
    if not data.startswith(b"%PDF-"):raise HTTPException(422,"Only PDF documents accepted")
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
    d=Document(tenant_id=u.tenant_id,campus_id=u.campus_id,owner_id=u.id,mime="application/pdf",digest=hashlib.sha256(data).hexdigest(),content=data)
    db.add(d);db.flush();audit(db,u,"DOCUMENT_UPLOAD",d.id);db.commit();return meta(d)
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
    d.status=p.status;audit(db,u,"DOCUMENT_"+p.status.upper(),id);db.commit();return meta(d)
@router.delete("/documents/{id}")
def remove(id:int,u=Depends(require_op("documents.submit")),db=Depends(get_db)):
    d=db.scalar(scope(u).where(Document.id==id,Document.owner_id==u.id).with_for_update())
    if not d:raise HTTPException(404,"Document unavailable")
    if d.status=="Approved":raise HTTPException(409,"Approved documents require retention review")
    db.delete(d);audit(db,u,"DOCUMENT_DELETE",id);db.commit();return {"deleted":True}
