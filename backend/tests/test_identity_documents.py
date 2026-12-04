from datetime import date,timedelta
from io import BytesIO
from types import SimpleNamespace
import hashlib
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.identity_documents import Credential,Document,now
from test_academic_workflows import scenario,PASSWORD
from pypdf import PdfWriter,PdfReader

ROOT="/api/v1/identity-documents"

@pytest.fixture
def session(scenario):
    _,gid,users,_=scenario
    with TestClient(app) as c:
        headers={}
        for key,(_,email) in users.items():
            r=c.post("/api/v1/auth/login",json={"email":email,"password":PASSWORD})
            assert r.status_code==200,r.text
            headers[key]={"Authorization":"Bearer "+r.json()["access_token"]}
        def call(method,path,role="student",status=200,**kw):
            r=c.request(method,ROOT+path,headers=headers[role],**kw)
            assert r.status_code==status,r.text
            return r
        yield call,gid,users

def pdf():
    out=BytesIO()
    writer=PdfWriter();writer.add_blank_page(width=200,height=200);writer.write(out)
    return out.getvalue()

def test_identity_rotation_scope_expiry_and_attendance(session):
    call,gid,users=session
    first=call("POST","/credential").json()
    assert "<svg" in first["qr_svg"]
    token=call("POST","/credential").json()["token"]
    call("POST","/verify","teacher",404,json={"token":first["token"]})
    assert call("POST","/verify","teacher",json={"token":token}).json()["id"]==users["student"][0]
    call("POST","/verify","outsider",404,json={"token":token})
    call("POST","/verify","student",403,json={"token":token})
    body={"token":token,"group_id":gid}
    assert call("POST","/attendance","teacher",json=body).json()["status"]=="Present"
    assert call("POST","/attendance","teacher",json=body).json()["already_recorded"]
    call("POST","/attendance","student",403,json=body)
    call("POST","/attendance","outsider",404,json=body)
    with SessionLocal() as db:
        row=db.get(Credential,hashlib.sha256(token.encode()).hexdigest());row.expires=now()-timedelta(seconds=1);db.commit()
    call("POST","/verify","teacher",404,json={"token":token})

def test_document_lifecycle(session,monkeypatch):
    call,_,_=session
    monkeypatch.setenv("DOCUMENT_REQUIRE_CLAMAV","true")
    monkeypatch.setattr("subprocess.run",lambda *a,**k:SimpleNamespace(returncode=0))
    raw=pdf()
    def upload(role="student",status=201,content=raw,**fields):
        return call("POST","/documents",role,status,files={"upload":("test.pdf",content,"application/pdf")},data=fields)
    d=upload(category="Academic",expires_on=(date.today()+timedelta(days=30)).isoformat()).json()
    path="/documents/"+str(d["id"])
    assert d["category"]=="Academic" and not d["expired"]
    assert call("GET",path+"/download").content==raw
    call("GET",path+"/download","other",404)
    call("GET",path+"/download","outsider",404)
    call("PUT",path+"/review","student",403,json={"status":"Approved"})
    call("PUT",path+"/review","admin",json={"status":"Approved"})
    call("DELETE",path,status=409)
    own=upload("admin").json()
    call("PUT","/documents/"+str(own["id"])+"/review","admin",409,json={"status":"Approved"})
    call("DELETE","/documents/"+str(own["id"]),"admin")
    upload(status=422,content=b"not a document")
    upload(status=422,expires_on="2000-01-01")
    with SessionLocal() as db:
        row=db.get(Document,d["id"]);row.content=b"tampered";db.commit()
    call("GET",path+"/download",status=409)

def test_image_conversion_and_scanner_fail_closed(session,monkeypatch):
    from PIL import Image
    call,_,_=session
    out=BytesIO();Image.new("RGB",(32,32),"white").save(out,format="PNG")
    files={"upload":("image.png",out.getvalue(),"image/png")}
    monkeypatch.setenv("DOCUMENT_REQUIRE_CLAMAV","true")
    for code,status in [(1,422),(2,503),(0,201)]:
        monkeypatch.setattr("subprocess.run",lambda *a,**k:SimpleNamespace(returncode=code))
        r=call("POST","/documents",status=status,files=files)
    d=r.json()
    raw=call("GET","/documents/"+str(d["id"])+"/download").content
    assert len(PdfReader(BytesIO(raw)).pages)==1
