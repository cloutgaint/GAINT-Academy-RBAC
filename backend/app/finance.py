from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .models import FeeInvoice, FeeReceipt, User, ParentStudentLink, Audit
from .database import get_db
from .security import current_user, require_roles
from .permissions import require_op

router=APIRouter(prefix="/api/v1/finance")
staff=require_roles("Institution Admin","Accounts")
class InvoiceIn(BaseModel):
    student_id:int
    title:str=Field(min_length=1,max_length=180)
    amount_paise:int=Field(gt=0,le=100000000)
    due_date:date
class ReceiptIn(BaseModel):
    reference:str=Field(min_length=1,max_length=120)

@router.get("/students")
def students(user:User=Depends(require_op("finance.students")),db:Session=Depends(get_db)):
    return [{"id":u.id,"name":u.name} for u in db.scalars(select(User).where(User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True)).order_by(User.name)).all()]

@router.get("/invoices")
def invoices(offset:int=Query(0,ge=0),limit:int=Query(50,ge=1,le=100),user:User=Depends(require_op("finance.invoices.read")),db:Session=Depends(get_db)):
    st=select(FeeInvoice,FeeReceipt).outerjoin(FeeReceipt,(FeeReceipt.invoice_id==FeeInvoice.id)&(FeeReceipt.tenant_id==user.tenant_id)).where(FeeInvoice.tenant_id==user.tenant_id)
    if user.role=="Student":st=st.where(FeeInvoice.student_id==user.id)
    elif user.role=="Parent / Guardian":
        st=st.where(FeeInvoice.student_id.in_(select(ParentStudentLink.student_user_id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.parent_user_id==user.id,ParentStudentLink.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True))))
    elif user.role not in {"Institution Admin","Accounts"}:raise HTTPException(403,"Finance access denied")
    return [{"id":i.id,"student_id":i.student_id,"title":i.title,"amount_paise":i.amount_paise,"due_date":i.due_date,"status":"Recorded paid" if rec else "Due","receipt_id":rec.id if rec else None,"reference":rec.reference if rec else None} for i,rec in db.execute(st.order_by(FeeInvoice.id.desc()).offset(offset).limit(limit))]

@router.post("/invoices",status_code=201)
def create_invoice(p:InvoiceIn,user:User=Depends(require_op("finance.invoices.create")),db:Session=Depends(get_db)):
    student=db.get(User,p.student_id)
    if not student or student.tenant_id!=user.tenant_id or student.role!="Student" or not student.is_active:raise HTTPException(404,"Student not found")
    i=FeeInvoice(tenant_id=user.tenant_id,**p.model_dump(exclude={"due_date"}),due_date=p.due_date.isoformat())
    db.add(i);db.flush();db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="FEE_INVOICE_CREATE",resource=f"invoice:{i.id}",details=""));db.commit();return {"id":i.id}

@router.post("/invoices/{iid}/receipt",status_code=201)
def receipt(iid:int,p:ReceiptIn,user:User=Depends(require_op("finance.receipts.create")),db:Session=Depends(get_db)):
    i=db.scalar(select(FeeInvoice).where(FeeInvoice.id==iid,FeeInvoice.tenant_id==user.tenant_id))
    if not i:raise HTTPException(404,"Invoice not found")
    ref=p.reference.strip()
    if not ref:raise HTTPException(422,"Reference required")
    rec=FeeReceipt(tenant_id=user.tenant_id,invoice_id=iid,reference=ref,recorded_by=user.id)
    db.add(rec);db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="MANUAL_PAYMENT_RECORD",resource=f"invoice:{iid}",details="Full invoice amount manually confirmed"))
    try:db.commit()
    except IntegrityError:
        db.rollback();raise HTTPException(409,"Invoice already paid or reference already used")
    return {"receipt_id":rec.id}
