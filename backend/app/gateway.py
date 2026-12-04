import os, json, hmac, hashlib, base64
from urllib.request import Request, urlopen
from urllib.error import URLError
from fastapi import APIRouter, Depends, HTTPException, Request as IncomingRequest
from sqlalchemy import select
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

@router.post("/invoices/{iid}/order")
def order(iid:int,u:User=Depends(require_op("finance.pay")),db:Session=Depends(get_db)):
    i=db.scalar(select(FeeInvoice).where(FeeInvoice.id==iid,FeeInvoice.tenant_id==u.tenant_id))
    if not i:raise HTTPException(404,"Invoice not found")
    if u.role=="Student":allowed=i.student_id==u.id
    elif u.role=="Parent / Guardian":
        allowed=bool(db.scalar(select(ParentStudentLink.id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.tenant_id==u.tenant_id,ParentStudentLink.parent_user_id==u.id,ParentStudentLink.student_user_id==i.student_id,User.tenant_id==u.tenant_id,User.role=="Student",User.is_active.is_(True))))
    else:allowed=False
    if not allowed:raise HTTPException(403,"Payment not permitted")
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
    i=db.get(FeeInvoice,o.invoice_id)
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
