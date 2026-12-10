import os, json, hmac, hashlib, base64, re
from urllib.request import Request, urlopen
from urllib.error import URLError
from fastapi import APIRouter, Depends, HTTPException, Request as IncomingRequest
from sqlalchemy import select
from pydantic import BaseModel, Field
from fastapi.responses import Response
from io import BytesIO
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from .models import GatewayOrder, FeeInvoice, FeeReceipt, FeePayment, FeeRefund, User, ParentStudentLink, Audit
from .security import current_user
from .permissions import require_op
from .database import get_db
from .finance import invoice_totals

router=APIRouter(prefix="/api/v1/gateway")

def credentials():
    key=os.getenv("RAZORPAY_KEY_ID","")
    secret=os.getenv("RAZORPAY_KEY_SECRET","")
    mode=os.getenv("RAZORPAY_MODE","test")
    if mode not in {"test","live"} or not key.startswith("rzp_"+mode+"_") or not secret or (mode=="live" and os.getenv("RAZORPAY_LIVE_APPROVAL")!="APPROVED"):raise HTTPException(503,"Payment gateway not configured or approved")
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

class OrderRequest(BaseModel):
    amount_paise:int|None=Field(default=None,gt=0,le=100000000)

@router.post("/invoices/{iid}/order")
def order(iid:int,p:OrderRequest|None=None,u:User=Depends(require_op("finance.pay")),db:Session=Depends(get_db)):
    i=payable_invoice(db,u,iid,lock=True)
    paid,adjusted,refunded=invoice_totals(db,u.tenant_id,iid)
    outstanding=i.amount_paise-paid-adjusted+refunded
    amount=p.amount_paise if p and p.amount_paise else outstanding
    if not 0<amount<=outstanding:raise HTTPException(409,"Invalid payment amount")
    key,_=credentials()
    existing=list(db.scalars(select(GatewayOrder).where(GatewayOrder.invoice_id==iid,GatewayOrder.tenant_id==u.tenant_id)))
    for o in existing:
        remote=gateway("orders/"+o.id)
        if remote.get("status")=="paid":
            for payment in gateway("orders/"+o.id+"/payments").get("items",[]):
                if payment.get("status")=="captured":settle(db,o,payment)
        elif remote.get("status") in {"created","attempted"}:
            if o.amount_paise!=amount:raise HTTPException(409,"An outstanding checkout exists for a different amount")
            return {"order_id":o.id,"key":key,"amount":amount,"currency":"INR"}
        else:raise HTTPException(409,"Unknown order status; contact Accounts")
    i=payable_invoice(db,u,iid,lock=True)
    paid,adjusted,refunded=invoice_totals(db,u.tenant_id,iid)
    if amount>i.amount_paise-paid-adjusted+refunded:raise HTTPException(409,"Balance changed; refresh invoice")
    data=gateway("orders",{"amount":amount,"currency":"INR","receipt":f"academy-{i.id}"})
    oid=data.get("id","")
    if not isinstance(oid,str) or not re.fullmatch(r"order_[A-Za-z0-9]+",oid) or data.get("amount")!=amount or data.get("currency")!="INR":raise HTTPException(502,"Invalid provider order")
    db.add(GatewayOrder(id=oid,tenant_id=u.tenant_id,invoice_id=i.id,amount_paise=amount));db.commit()
    return {"order_id":oid,"key":key,"amount":amount,"currency":"INR"}

def valid_signature(raw,signature,secret):
    return bool(secret and isinstance(signature,str) and re.fullmatch(r"[a-f0-9]{64}",signature) and hmac.compare_digest(hmac.new(secret.encode(),raw,hashlib.sha256).hexdigest(),signature))

@router.post("/webhook")
async def webhook(request:IncomingRequest,db:Session=Depends(get_db)):
    secret=os.getenv("RAZORPAY_WEBHOOK_SECRET","")
    if not secret:raise HTTPException(503,"Webhook not configured")
    buffer=bytearray()
    async for chunk in request.stream():
        if len(buffer)+len(chunk)>262144:raise HTTPException(413,"Webhook too large")
        buffer.extend(chunk)
    raw=bytes(buffer)
    if not valid_signature(raw,request.headers.get("X-Razorpay-Signature",""),secret):raise HTTPException(401,"Invalid signature")
    try:data=json.loads(raw)
    except ValueError:raise HTTPException(400,"Invalid JSON")
    if not isinstance(data,dict):raise HTTPException(400,"Invalid webhook object")
    if data.get("event")!="payment.captured":return {"ignored":True}
    p=data
    for field in ("payload","payment","entity"):
        p=p.get(field) if isinstance(p,dict) else None
    if not isinstance(p,dict):raise HTTPException(400,"Invalid payment entity")
    oid=p.get("order_id")
    if not isinstance(oid,str) or not re.fullmatch(r"order_[A-Za-z0-9]{1,94}",oid):raise HTTPException(400,"Invalid order identifier")
    o=db.get(GatewayOrder,oid)
    if not o:return {"ignored":True}
    pid=p.get("id","")
    if not isinstance(pid,str) or not re.fullmatch(r"pay_[A-Za-z0-9]+",pid):raise HTTPException(400,"Invalid payment identifier")
    verified=gateway("payments/"+pid)
    if verified.get("id")!=pid:raise HTTPException(409,"Provider payment mismatch")
    return settle(db,o,verified)

def settle(db,o,p):
    i=db.scalar(select(FeeInvoice).where(FeeInvoice.id==o.invoice_id).with_for_update())
    if not i or i.tenant_id!=o.tenant_id or p.get("order_id")!=o.id or p.get("amount")!=o.amount_paise or p.get("currency")!="INR" or p.get("status")!="captured" or not p.get("id"):raise HTTPException(409,"Payment mismatch")
    legacy=db.scalar(select(FeeReceipt).where(FeeReceipt.tenant_id==i.tenant_id,FeeReceipt.reference==p["id"]))
    existing=db.scalar(select(FeePayment).where(FeePayment.tenant_id==i.tenant_id,FeePayment.reference==p["id"]))
    if legacy or existing:
        if (legacy or existing).invoice_id!=i.id:raise HTTPException(409,"Payment reference conflict")
        return {"ok":True}
    paid,adjusted,refunded=invoice_totals(db,i.tenant_id,i.id)
    if o.amount_paise>i.amount_paise-paid-adjusted+refunded:raise HTTPException(409,"Ledger changed; manual reconciliation required")
    db.add(FeePayment(tenant_id=i.tenant_id,invoice_id=i.id,amount_paise=o.amount_paise,reference=p["id"],method="Gateway",recorded_by=i.student_id))
    db.add(Audit(tenant_id=i.tenant_id,actor="razorpay-webhook",action="PAYMENT_CAPTURED",resource=f"invoice:{i.id}",details="Verified provider capture"))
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
    paid,adjusted,refunded=invoice_totals(db,i.tenant_id,i.id)
    return {"status":"Paid" if paid+adjusted-refunded>=i.amount_paise else "Partial"}

@router.post("/invoices/{iid}/refresh")
def refresh_payment(iid:int,u=Depends(require_op("finance.pay")),db=Depends(get_db)):
    i=payable_invoice(db,u,iid)
    orders=list(db.scalars(select(GatewayOrder).where(GatewayOrder.invoice_id==iid,GatewayOrder.tenant_id==u.tenant_id)))
    attempts=[]
    for o in orders:
        for p in gateway("orders/"+o.id+"/payments").get("items",[]):
            if p.get("order_id")!=o.id:raise HTTPException(409,"Provider order mismatch")
            if p.get("status")=="captured":settle(db,o,p)
            attempts.append({"reference":p.get("id"),"status":p.get("status")})
    paid,adjusted,refunded=invoice_totals(db,i.tenant_id,i.id)
    outstanding=max(0,i.amount_paise-paid-adjusted+refunded)
    return {"status":"Paid" if not outstanding else "Partial" if paid else "Pending","outstanding_paise":outstanding,"attempts":attempts}

@router.get("/invoices/{iid}/status")
def payment_status(iid:int,u=Depends(require_op("finance.pay")),db=Depends(get_db)):
    i=payable_invoice(db,u,iid)
    rec=db.scalar(select(FeeReceipt).where(FeeReceipt.invoice_id==i.id,FeeReceipt.tenant_id==u.tenant_id))
    paid,adjusted,refunded=invoice_totals(db,i.tenant_id,i.id)
    return {"status":"Paid" if paid+adjusted-refunded>=i.amount_paise else "Partial" if paid else "Pending","receipt_id":rec.id if rec else None}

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
    if not captured:return {"status":"Pending"}
    for o,p in captured: settle(db,o,p)
    paid,adjusted,refunded=invoice_totals(db,i.tenant_id,i.id)
    return {"status":"Paid" if paid+adjusted-refunded>=i.amount_paise else "Partial"}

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

@router.get("/invoices/{iid}/transactions")
def transactions(iid:int,u=Depends(require_op("finance.invoices.read")),db=Depends(get_db)):
    if u.role in {"Student","Parent / Guardian"}:i=payable_invoice(db,u,iid)
    else:
        i=db.scalar(select(FeeInvoice).where(FeeInvoice.id==iid,FeeInvoice.tenant_id==u.tenant_id))
        if not i:raise HTTPException(404,"Invoice not found")
    payments=list(db.scalars(select(FeePayment).where(FeePayment.invoice_id==i.id,FeePayment.tenant_id==u.tenant_id).order_by(FeePayment.id.desc())))
    legacy=list(db.scalars(select(FeeReceipt).where(FeeReceipt.invoice_id==i.id,FeeReceipt.tenant_id==u.tenant_id)))
    return [{"id":p.id,"amount_paise":p.amount_paise,"reference":p.reference,"method":p.method,"status":p.status,"created_at":p.created_at,"refunds":[{"amount_paise":r.amount_paise,"status":r.status} for r in db.scalars(select(FeeRefund).where(FeeRefund.payment_id==p.id,FeeRefund.tenant_id==u.tenant_id))]} for p in payments]+[{"id":None,"amount_paise":i.amount_paise,"reference":r.reference,"method":"Legacy","status":"Captured","created_at":r.created_at,"refunds":[]} for r in legacy]

@router.post("/refunds/{rid}/execute")
def execute_refund(rid:int,u=Depends(require_op("finance.manage")),db=Depends(get_db)):
    r=db.scalar(select(FeeRefund).where(FeeRefund.id==rid,FeeRefund.tenant_id==u.tenant_id).with_for_update())
    if not r:raise HTTPException(404,"Refund not found")
    if r.status=="Completed":return {"status":r.status,"reference":r.reference}
    if r.status!="Approved" or r.created_by==u.id:raise HTTPException(403,"Independent approved refund required")
    p=db.scalar(select(FeePayment).where(FeePayment.id==r.payment_id,FeePayment.tenant_id==u.tenant_id))
    if not p or p.method!="Gateway" or not p.reference.startswith("pay_") or not p.reference[4:].isalnum():raise HTTPException(409,"Not a gateway payment")
    # Persist intent before external mutation. Never blindly retry an ambiguous provider response.
    marker="academy-refund-"+str(r.id)
    if r.reference and r.reference!=marker:raise HTTPException(409,"Existing refund reference requires review")
    previous=bool(r.reference)
    r.reference=marker;db.commit()
    items=[]
    for offset in range(0,10000,100):
        batch=gateway("payments/"+p.reference+"/refunds?count=100&skip="+str(offset)).get("items",[])
        items.extend(batch)
        if len(batch)<100:break
    else:raise HTTPException(409,"Refund history exceeds reconciliation limit; manual review required")
    matches=[x for x in items if (x.get("notes") or {}).get("academy_refund")==marker]
    if len(matches)>1:raise HTTPException(409,"Duplicate provider refunds require review")
    if matches:remote=matches[0]
    elif previous:raise HTTPException(409,"Refund outcome uncertain; reconcile with provider before retry")
    else:remote=gateway("payments/"+p.reference+"/refund",{"amount":r.amount_paise,"notes":{"academy_refund":marker}})
    if remote.get("payment_id")!=p.reference or remote.get("amount")!=r.amount_paise or not isinstance(remote.get("id"),str) or not remote["id"].startswith("rfnd_") or not remote["id"][5:].isalnum():raise HTTPException(409,"Refund mismatch")
    if remote.get("status")!="processed":return {"status":"Pending provider confirmation"}
    r=db.scalar(select(FeeRefund).where(FeeRefund.id==rid,FeeRefund.tenant_id==u.tenant_id).with_for_update())
    if not r:raise HTTPException(404,"Refund not found")
    if r.status=="Completed":
        if r.reference!=remote["id"]:raise HTTPException(409,"Refund reference conflict")
        return {"status":r.status,"reference":r.reference}
    if r.status!="Approved" or r.reference!=marker:raise HTTPException(409,"Refund changed during reconciliation")
    r.status="Completed";r.reference=remote["id"]
    db.add(Audit(tenant_id=u.tenant_id,actor=u.email,action="GATEWAY_REFUND_COMPLETED",resource=f"refund:{rid}",details=r.reference));db.commit()
    return {"status":r.status,"reference":r.reference}
