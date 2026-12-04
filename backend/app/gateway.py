import os, json, hmac, hashlib, base64
from urllib.request import Request, urlopen
from urllib.error import URLError
from fastapi import APIRouter, Depends, HTTPException, Request as IncomingRequest
from sqlalchemy import select
from pydantic import BaseModel, Field
from fastapi.responses import Response
from io import BytesIO
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from .models import GatewayOrder, FeeInvoice, FeeReceipt, User, ParentStudentLink, Audit
from .security import current_user
from .permissions import require_op
from .database import get_db
from .finance import invoice_totals

router=APIRouter(prefix="/api/v1/gateway")

def credentials():
    key=os.getenv("RAZORPAY_KEY_ID","")
    secret=os.getenv("RAZORPAY_KEY_SECRET","")
    if not key.startswith("rzp_test_") or not secret:raise HTTPException(503,"Sandbox payment gateway not configured")
    return key,secret

def gateway(path, payload=None):
    key,secret=credentials()
    auth=base64.b64encode(f"{key}:{secret}".encode()).decode()
    req=Request("https://api.razorpay.com/v1/"+path,data=json.dumps(payload).encode() if payload is not None else None,headers={"Authorization":"Basic "+auth,"Content-Type":"application/json"})
    try:
        with urlopen(req,timeout=15) as response:return json.load(response)
    except (URLError,ValueError,TimeoutError):raise HTTPException(502,"Payment provider unavailable")

def payable_invoice(db,u,iid,lock=False):
    q=select(FeeInvoice).where(FeeInvoice.id==iid,FeeInvoice.tenant_id==u.tenant_id)
    i=db.scalar(q.with_for_update() if lock else q)
    if not i:raise HTTPException(404,"Invoice not found")
    if u.role=="Student":allowed=i.student_id==u.id
    elif u.role=="Parent / Guardian":
        allowed=bool(db.scalar(select(ParentStudentLink.id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.tenant_id==u.tenant_id,ParentStudentLink.parent_user_id==u.id,ParentStudentLink.student_user_id==i.student_id,User.tenant_id==u.tenant_id,User.role=="Student",User.is_active.is_(True))))
    else:allowed=False
    if not allowed:raise HTTPException(403,"Payment not permitted")
    return i

@router.post("/invoices/{iid}/order")
def order(iid:int,u:User=Depends(require_op("finance.pay")),db:Session=Depends(get_db)):
    i=payable_invoice(db,u,iid,lock=True)
    if db.scalar(select(FeeReceipt.id).where(FeeReceipt.invoice_id==iid)):raise HTTPException(409,"Invoice already settled")
    if any(invoice_totals(db,u.tenant_id,iid)):raise HTTPException(409,"Adjusted or partially paid invoices require Accounts settlement")
    key,_=credentials()
    existing=db.scalar(select(GatewayOrder).where(GatewayOrder.invoice_id==iid,GatewayOrder.tenant_id==u.tenant_id).order_by(GatewayOrder.created_at.desc()))
    if existing:oid=existing.id
    else:
        data=gateway("orders",{"amount":i.amount_paise,"currency":"INR","receipt":f"academy-{i.id}"})
        oid=data["id"];db.add(GatewayOrder(id=oid,tenant_id=u.tenant_id,invoice_id=i.id,amount_paise=i.amount_paise));db.commit()
    return {"order_id":oid,"key":key,"amount":i.amount_paise,"currency":"INR"}

def valid_signature(raw,signature,secret):
    return bool(secret and signature and hmac.compare_digest(hmac.new(secret.encode(),raw,hashlib.sha256).hexdigest(),signature))

@router.post("/webhook")
async def webhook(request:IncomingRequest,db:Session=Depends(get_db)):
    secret=os.getenv("RAZORPAY_WEBHOOK_SECRET","")
    if not secret:raise HTTPException(503,"Webhook not configured")
    raw=await request.body()
    if not valid_signature(raw,request.headers.get("X-Razorpay-Signature",""),secret):raise HTTPException(401,"Invalid signature")
    try:data=json.loads(raw)
    except ValueError:raise HTTPException(400,"Invalid JSON")
    if data.get("event")!="payment.captured":return {"ignored":True}
    p=data.get("payload",{}).get("payment",{}).get("entity",{})
    o=db.get(GatewayOrder,p.get("order_id",""))
    if not o:return {"ignored":True}
    return settle(db,o,p)

def settle(db,o,p):
    i=db.scalar(select(FeeInvoice).where(FeeInvoice.id==o.invoice_id).with_for_update())
    if not i or i.tenant_id!=o.tenant_id or p.get("amount")!=o.amount_paise or i.amount_paise!=o.amount_paise or p.get("currency")!="INR" or p.get("status")!="captured" or not p.get("id"):raise HTTPException(409,"Payment mismatch")
    existing=db.scalar(select(FeeReceipt).where(FeeReceipt.invoice_id==i.id))
    if existing:
        if existing.reference==p["id"]:return {"ok":True}
        raise HTTPException(409,"Settlement conflict; manual reconciliation required")
    if any(invoice_totals(db,i.tenant_id,i.id)):raise HTTPException(409,"Ledger changed; manual reconciliation required")
    # Attribute automated settlement to the invoice student, not an invented staff account.
    db.add(FeeReceipt(tenant_id=i.tenant_id,invoice_id=i.id,reference=p["id"],recorded_by=i.student_id))
    db.add(Audit(tenant_id=i.tenant_id,actor="razorpay-webhook",action="PAYMENT_CAPTURED",resource=f"invoice:{i.id}",details="Verified sandbox webhook"))
    try:db.commit()
    except IntegrityError:db.rollback();raise HTTPException(409,"Concurrent settlement; retry")
    return {"ok":True}

class Confirmation(BaseModel):
    order_id:str=Field(pattern=r"^order_[A-Za-z0-9]+$",max_length=100)
    payment_id:str=Field(pattern=r"^pay_[A-Za-z0-9]+$",max_length=100)
    signature:str=Field(pattern=r"^[a-f0-9]{64}$")

@router.post("/invoices/{iid}/confirm")
def confirm(iid:int,p:Confirmation,u=Depends(require_op("finance.pay")),db=Depends(get_db)):
    i=payable_invoice(db,u,iid)
    o=db.get(GatewayOrder,p.order_id)
    if not o or o.invoice_id!=i.id or o.tenant_id!=u.tenant_id:raise HTTPException(404,"Order not found")
    _,secret=credentials()
    if not valid_signature((o.id+"|"+p.payment_id).encode(),p.signature,secret):raise HTTPException(401,"Invalid checkout signature")
    payment=gateway("payments/"+p.payment_id)
    if payment.get("id")!=p.payment_id or payment.get("order_id")!=o.id or payment.get("amount")!=o.amount_paise or payment.get("currency")!="INR":raise HTTPException(409,"Payment mismatch")
    if payment.get("status")!="captured":return {"status":"Pending"}
    settle(db,o,payment)
    return {"status":"Paid"}

@router.get("/invoices/{iid}/status")
def payment_status(iid:int,u=Depends(require_op("finance.pay")),db=Depends(get_db)):
    i=payable_invoice(db,u,iid)
    rec=db.scalar(select(FeeReceipt).where(FeeReceipt.invoice_id==i.id,FeeReceipt.tenant_id==u.tenant_id))
    return {"status":"Paid" if rec else "Pending","receipt_id":rec.id if rec else None}

@router.post("/invoices/{iid}/reconcile")
def reconcile_order(iid:int,u=Depends(require_op("finance.manage")),db=Depends(get_db)):
    i=db.scalar(select(FeeInvoice).where(FeeInvoice.id==iid,FeeInvoice.tenant_id==u.tenant_id))
    if not i:raise HTTPException(404,"Invoice not found")
    orders=list(db.scalars(select(GatewayOrder).where(GatewayOrder.invoice_id==iid,GatewayOrder.tenant_id==u.tenant_id)))
    if not orders:raise HTTPException(404,"Gateway order not found")
    captured=[]
    for o in orders:
        data=gateway("orders/"+o.id+"/payments")
        for p in data.get("items",[]):
            if p.get("status")=="captured":
                if p.get("order_id")!=o.id:raise HTTPException(409,"Provider order mismatch")
                captured.append((o,p))
    if len(captured)>1:raise HTTPException(409,"Multiple captures require independent review")
    if not captured:return {"status":"Pending"}
    settle(db,*captured[0])
    return {"status":"Paid"}

@router.get("/invoices/{iid}/receipt.pdf")
def receipt_pdf(iid:int,u=Depends(require_op("finance.invoices.read")),db=Depends(get_db)):
    if u.role in {"Student","Parent / Guardian"}:i=payable_invoice(db,u,iid)
    else:
        i=db.scalar(select(FeeInvoice).where(FeeInvoice.id==iid,FeeInvoice.tenant_id==u.tenant_id))
        if not i:raise HTTPException(404,"Invoice not found")
    r=db.scalar(select(FeeReceipt).where(FeeReceipt.invoice_id==i.id,FeeReceipt.tenant_id==u.tenant_id))
    if not r:raise HTTPException(404,"Receipt not found")
    from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer
    from reportlab.lib.styles import getSampleStyleSheet
    from xml.sax.saxutils import escape
    out=BytesIO();styles=getSampleStyleSheet()
    lines=["GAINT Academy — Fee receipt",f"Receipt: {r.id}",f"Invoice: {i.id}",i.title,f"Amount received: INR {i.amount_paise/100:,.2f}",f"Reference: {r.reference}",f"Recorded: {r.created_at} UTC"]
    SimpleDocTemplate(out).build([Paragraph(escape(str(line)),styles["Title" if n==0 else "Normal"]) for n,line in enumerate(lines)])
    return Response(out.getvalue(),media_type="application/pdf",headers={"Content-Disposition":f'attachment; filename="receipt-{r.id}.pdf"',"Cache-Control":"no-store"})
