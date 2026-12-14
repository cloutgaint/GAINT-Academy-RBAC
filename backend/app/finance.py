from datetime import date, timedelta
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select, func, text
from xml.sax.saxutils import escape
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .models import FeeInvoice, FeeReceipt, User, ParentStudentLink, Audit, FeeStructure, FeeGroupAllocation, FeeInstallment, FeeInvoicePlan, FeePayment, FeeAdjustment, FeeRefund, ReconciliationRun, AcademicAllocation, AcademicGroup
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
    rows=[]
    for i,rec in db.execute(st.order_by(FeeInvoice.id.desc()).offset(offset).limit(limit)):
        b=balance_data(db,i)
        rows.append({"id":i.id,"student_id":i.student_id,"title":i.title,"due_date":i.due_date,**b,"status":"Paid" if not b["outstanding_paise"] else "Partial" if b["paid_paise"] else "Due","receipt_id":rec.id if rec else None,"reference":rec.reference if rec else None})
    return rows

@router.post("/invoices",status_code=201)
def create_invoice(p:InvoiceIn,user:User=Depends(require_op("finance.invoices.create")),db:Session=Depends(get_db)):
    student=db.get(User,p.student_id)
    if not student or student.tenant_id!=user.tenant_id or student.role!="Student" or not student.is_active:raise HTTPException(404,"Student not found")
    i=FeeInvoice(tenant_id=user.tenant_id,**p.model_dump(exclude={"due_date"}),due_date=p.due_date.isoformat())
    db.add(i);db.flush();db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="FEE_INVOICE_CREATE",resource=f"invoice:{i.id}",details=""));db.commit();return {"id":i.id}

@router.post("/invoices/{iid}/receipt",status_code=201)
def receipt(iid:int,p:ReceiptIn,user:User=Depends(require_op("finance.receipts.create")),db:Session=Depends(get_db)):
    i=db.scalar(select(FeeInvoice).where(FeeInvoice.id==iid,FeeInvoice.tenant_id==user.tenant_id).with_for_update())
    if not i:raise HTTPException(404,"Invoice not found")
    ref=p.reference.strip()
    if not ref:raise HTTPException(422,"Reference required")
    if any(invoice_totals(db,user.tenant_id,iid)):raise HTTPException(409,"Use the ledger payment workflow for adjusted or partially paid invoices")
    rec=FeeReceipt(tenant_id=user.tenant_id,invoice_id=iid,reference=ref,recorded_by=user.id)
    db.add(rec);db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="MANUAL_PAYMENT_RECORD",resource=f"invoice:{iid}",details="Full invoice amount manually confirmed"))
    try:db.commit()
    except IntegrityError:
        db.rollback();raise HTTPException(409,"Invoice already paid or reference already used")
    return {"receipt_id":rec.id}

class StructureIn(BaseModel):
    code:str=Field(min_length=1,max_length=60)
    name:str=Field(min_length=1,max_length=180)
    amount_paise:int=Field(gt=0,le=100000000)
    installments:int=Field(ge=1,le=24)
    late_fee_paise_per_day:int=Field(ge=0,le=1000000)

@router.get("/structures")
def structures(user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    return [{"id":x.id,"code":x.code,"name":x.name,"amount_paise":x.amount_paise,"installments":x.installments,"late_fee_paise_per_day":x.late_fee_paise_per_day,"active":x.active} for x in db.scalars(select(FeeStructure).where(FeeStructure.tenant_id==user.tenant_id).order_by(FeeStructure.name)).all()]

@router.post("/structures",status_code=201)
def create_structure(p:StructureIn,user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    row=FeeStructure(tenant_id=user.tenant_id,**p.model_dump());db.add(row)
    try:db.flush();db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="FEE_STRUCTURE_CREATE",resource=f"fee-structure:{row.id}",details=p.name));db.commit()
    except IntegrityError:db.rollback();raise HTTPException(409,"Fee structure code already exists")
    return {"id":row.id}

class FeeGroupIn(BaseModel):
    structure_id:int
    group_id:int

@router.post("/structure-allocations",status_code=201)
def allocate_structure(p:FeeGroupIn,user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    structure=db.scalar(select(FeeStructure).where(FeeStructure.id==p.structure_id,FeeStructure.tenant_id==user.tenant_id,FeeStructure.active.is_(True)))
    group=db.scalar(select(AcademicGroup).where(AcademicGroup.id==p.group_id,AcademicGroup.tenant_id==user.tenant_id))
    if not structure or not group:raise HTTPException(404,"Fee structure or academic group not found")
    row=FeeGroupAllocation(tenant_id=user.tenant_id,**p.model_dump());db.add(row)
    try:db.commit()
    except IntegrityError:db.rollback();raise HTTPException(409,"Fee structure already allocated to group")
    return {"id":row.id}

class BulkFeeIn(BaseModel):
    structure_id:int
    group_id:int
    first_due_date:date

@router.post("/bulk-generate",status_code=201)
def bulk_generate(p:BulkFeeIn,user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    if db.bind.dialect.name=="postgresql":db.execute(text("SELECT pg_advisory_xact_lock(74130, :tenant)"),{"tenant":user.tenant_id})
    structure=db.scalar(select(FeeStructure).join(FeeGroupAllocation,FeeGroupAllocation.structure_id==FeeStructure.id).where(FeeStructure.id==p.structure_id,FeeStructure.active.is_(True),FeeStructure.tenant_id==user.tenant_id,FeeGroupAllocation.group_id==p.group_id,FeeGroupAllocation.tenant_id==user.tenant_id))
    if not structure:raise HTTPException(404,"Allocated fee structure not found")
    student_ids=db.scalars(select(AcademicAllocation.user_id).join(User,User.id==AcademicAllocation.user_id).where(AcademicAllocation.tenant_id==user.tenant_id,AcademicAllocation.group_id==p.group_id,User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True)).distinct()).all()
    generated=0
    for student_id in student_ids:
        duplicate=db.scalar(select(FeeInvoice.id).where(FeeInvoice.tenant_id==user.tenant_id,FeeInvoice.student_id==student_id,FeeInvoice.title==structure.name,FeeInvoice.due_date==p.first_due_date.isoformat()))
        if duplicate:continue
        invoice=FeeInvoice(tenant_id=user.tenant_id,student_id=student_id,title=structure.name,amount_paise=structure.amount_paise,due_date=p.first_due_date.isoformat());db.add(invoice);db.flush()
        db.add(FeeInvoicePlan(invoice_id=invoice.id,tenant_id=user.tenant_id,structure_id=structure.id))
        base,extra=divmod(structure.amount_paise,structure.installments)
        for sequence in range(1,structure.installments+1):
            db.add(FeeInstallment(tenant_id=user.tenant_id,invoice_id=invoice.id,sequence=sequence,amount_paise=base+(1 if sequence<=extra else 0),due_date=(p.first_due_date+timedelta(days=30*(sequence-1))).isoformat()))
        generated+=1
    db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="BULK_FEE_GENERATE",resource=f"group:{p.group_id}",details=f"generated={generated}"));db.commit();return {"generated":generated}

def invoice_totals(db,tenant_id,iid):
    legacy=db.scalar(select(FeeInvoice.amount_paise).join(FeeReceipt,FeeReceipt.invoice_id==FeeInvoice.id).where(FeeInvoice.id==iid,FeeInvoice.tenant_id==tenant_id,FeeReceipt.tenant_id==tenant_id)) or 0
    paid=db.scalar(select(func.coalesce(func.sum(FeePayment.amount_paise),0)).where(FeePayment.tenant_id==tenant_id,FeePayment.invoice_id==iid,FeePayment.status=="Captured")) or 0
    adjustments=db.scalar(select(func.coalesce(func.sum(FeeAdjustment.amount_paise),0)).where(FeeAdjustment.tenant_id==tenant_id,FeeAdjustment.invoice_id==iid,FeeAdjustment.status=="Approved")) or 0
    refunded=db.scalar(select(func.coalesce(func.sum(FeeRefund.amount_paise),0)).join(FeePayment,FeePayment.id==FeeRefund.payment_id).where(FeeRefund.tenant_id==tenant_id,FeePayment.invoice_id==iid,FeeRefund.status=="Completed")) or 0
    return int(paid)+int(legacy),int(adjustments),int(refunded)

@router.get("/invoices/{iid}/balance")
def invoice_balance(iid:int,user:User=Depends(require_op("finance.invoices.read")),db:Session=Depends(get_db)):
    invoice=db.scalar(select(FeeInvoice).where(FeeInvoice.id==iid,FeeInvoice.tenant_id==user.tenant_id).with_for_update())
    if not invoice:raise HTTPException(404,"Invoice not found")
    if user.role=="Student" and invoice.student_id!=user.id:raise HTTPException(404,"Invoice not found")
    if user.role=="Parent / Guardian" and not db.scalar(select(ParentStudentLink.id).where(ParentStudentLink.parent_user_id==user.id,ParentStudentLink.student_user_id==invoice.student_id,ParentStudentLink.tenant_id==user.tenant_id)):raise HTTPException(404,"Invoice not found")
    return balance_data(db,invoice)

def balance_data(db,invoice):
    iid=invoice.id;tenant=invoice.tenant_id
    paid,adjusted,refunded=invoice_totals(db,tenant,iid)
    plan=db.scalar(select(FeeInvoicePlan).where(FeeInvoicePlan.invoice_id==iid,FeeInvoicePlan.tenant_id==tenant));structure=db.get(FeeStructure,plan.structure_id) if plan else None
    base=max(0,invoice.amount_paise-adjusted-paid+refunded);late=0
    installments=[{"sequence":x.sequence,"amount_paise":x.amount_paise,"due_date":x.due_date} for x in db.scalars(select(FeeInstallment).where(FeeInstallment.invoice_id==iid,FeeInstallment.tenant_id==tenant).order_by(FeeInstallment.sequence)).all()]
    remaining=max(0,paid-refunded+adjusted)
    for item in installments:
        settled=min(remaining,item["amount_paise"]);remaining-=settled;item["outstanding_paise"]=item["amount_paise"]-settled
        if item["outstanding_paise"] and structure:late+=max(0,(date.today()-date.fromisoformat(item["due_date"])).days)*structure.late_fee_paise_per_day
    return {"invoice_id":iid,"amount_paise":invoice.amount_paise,"paid_paise":paid,"adjusted_paise":adjusted,"refunded_paise":refunded,"late_fee_paise":late,"outstanding_paise":base,"installments":installments}

class PartialPaymentIn(BaseModel):
    amount_paise:int=Field(gt=0,le=100000000)
    reference:str=Field(min_length=1,max_length=120)
    method:Literal["Cash","Bank","Cheque","Card","Gateway"]

@router.post("/invoices/{iid}/payments",status_code=201)
def partial_payment(iid:int,p:PartialPaymentIn,user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    invoice=db.scalar(select(FeeInvoice).where(FeeInvoice.id==iid,FeeInvoice.tenant_id==user.tenant_id).with_for_update())
    if not invoice:raise HTTPException(404,"Invoice not found")
    paid,adjusted,refunded=invoice_totals(db,user.tenant_id,iid);outstanding=invoice.amount_paise-adjusted-paid+refunded
    if p.amount_paise>outstanding:raise HTTPException(409,"Payment exceeds outstanding amount")
    ref=p.reference.strip()
    if not ref or p.method=="Gateway":raise HTTPException(422,"Verified manual payment reference and method required")
    if db.scalar(select(FeeReceipt.id).where(FeeReceipt.tenant_id==user.tenant_id,FeeReceipt.reference==ref)):raise HTTPException(409,"Payment reference already used")
    row=FeePayment(tenant_id=user.tenant_id,invoice_id=iid,recorded_by=user.id,**p.model_dump(exclude={"reference"}),reference=ref);db.add(row)
    try:db.flush();db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="PARTIAL_PAYMENT",resource=f"invoice:{iid}",details=str(p.amount_paise)));db.commit()
    except IntegrityError:db.rollback();raise HTTPException(409,"Payment reference already used")
    return {"id":row.id,"outstanding_paise":outstanding-p.amount_paise}

class AdjustmentIn(BaseModel):
    kind:Literal["Concession","Scholarship"]
    amount_paise:int=Field(gt=0,le=100000000)
    reason:str=Field(min_length=1,max_length=2000)

@router.post("/invoices/{iid}/adjustments",status_code=201)
def adjustment(iid:int,p:AdjustmentIn,user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    invoice=db.scalar(select(FeeInvoice).where(FeeInvoice.id==iid,FeeInvoice.tenant_id==user.tenant_id).with_for_update())
    if not invoice or p.amount_paise>invoice.amount_paise:raise HTTPException(422,"Invalid invoice adjustment")
    paid,adjusted,refunded=invoice_totals(db,user.tenant_id,iid)
    if p.amount_paise>invoice.amount_paise-paid-adjusted+refunded:raise HTTPException(409,"Adjustment exceeds outstanding amount")
    row=FeeAdjustment(tenant_id=user.tenant_id,invoice_id=iid,created_by=user.id,status="Approved",**p.model_dump());db.add(row);db.commit();return {"id":row.id,"status":row.status}

class RefundIn(BaseModel):
    payment_id:int
    amount_paise:int=Field(gt=0)
    reason:str=Field(min_length=1,max_length=2000)

@router.post("/refunds",status_code=201)
def request_refund(p:RefundIn,user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    payment=db.scalar(select(FeePayment).where(FeePayment.id==p.payment_id,FeePayment.tenant_id==user.tenant_id,FeePayment.status=="Captured").with_for_update())
    already=db.scalar(select(func.coalesce(func.sum(FeeRefund.amount_paise),0)).where(FeeRefund.payment_id==p.payment_id,FeeRefund.status.in_(["Pending","Approved","Completed"]))) or 0
    if not payment or p.amount_paise+already>payment.amount_paise:raise HTTPException(409,"Refund exceeds captured payment")
    row=FeeRefund(tenant_id=user.tenant_id,created_by=user.id,**p.model_dump());db.add(row);db.commit();return {"id":row.id,"status":row.status}

class RefundDecision(BaseModel):
    status:Literal["Approved","Rejected","Completed"]
    reference:str=Field(default="",max_length=120)

@router.put("/refunds/{rid}")
def decide_refund(rid:int,p:RefundDecision,user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    row=db.scalar(select(FeeRefund).where(FeeRefund.id==rid,FeeRefund.tenant_id==user.tenant_id).with_for_update())
    if not row:raise HTTPException(404,"Refund not found")
    if (row.status,p.status) not in {("Pending","Approved"),("Pending","Rejected"),("Approved","Completed")}:raise HTTPException(409,"Invalid refund transition")
    if p.status=="Approved" and row.created_by==user.id:raise HTTPException(403,"Refund requires independent approval")
    if p.status=="Completed" and db.get(FeePayment,row.payment_id).method=="Gateway":raise HTTPException(409,"Use verified gateway refund execution")
    if p.status=="Completed" and not p.reference.strip():raise HTTPException(422,"Completion reference required")
    row.status=p.status;row.reference=p.reference.strip();db.add(Audit(tenant_id=user.tenant_id,actor=user.email,action="REFUND_"+p.status.upper(),resource=f"refund:{rid}",details=row.reference));db.commit();return {"status":row.status}

class ReconcileIn(BaseModel):
    statement_reference:str=Field(min_length=1,max_length=120)
    payment_references:list[str]=Field(max_length=5000)

@router.post("/reconcile",status_code=201)
def reconcile(p:ReconcileIn,user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    known=set(db.scalars(select(FeePayment.reference).where(FeePayment.tenant_id==user.tenant_id,FeePayment.reference.in_(p.payment_references))).all())
    row=ReconciliationRun(tenant_id=user.tenant_id,statement_reference=p.statement_reference,matched_count=len(known),unmatched_count=len(set(p.payment_references)-known),details=",".join(sorted(set(p.payment_references)-known)),created_by=user.id);db.add(row);db.commit();return {"id":row.id,"matched":row.matched_count,"unmatched":row.unmatched_count}

@router.get("/reports/summary")
def finance_report(user:User=Depends(require_op("finance.report")),db:Session=Depends(get_db)):
    invoice_count,billed=db.execute(select(func.count(FeeInvoice.id),func.coalesce(func.sum(FeeInvoice.amount_paise),0)).where(FeeInvoice.tenant_id==user.tenant_id)).one()
    legacy=db.scalar(select(func.coalesce(func.sum(FeeInvoice.amount_paise),0)).join(FeeReceipt,FeeReceipt.invoice_id==FeeInvoice.id).where(FeeInvoice.tenant_id==user.tenant_id,FeeReceipt.tenant_id==user.tenant_id)) or 0
    collected=db.scalar(select(func.coalesce(func.sum(FeePayment.amount_paise),0)).where(FeePayment.tenant_id==user.tenant_id,FeePayment.status=="Captured")) or 0
    adjusted=db.scalar(select(func.coalesce(func.sum(FeeAdjustment.amount_paise),0)).where(FeeAdjustment.tenant_id==user.tenant_id,FeeAdjustment.status=="Approved")) or 0
    refunded=db.scalar(select(func.coalesce(func.sum(FeeRefund.amount_paise),0)).where(FeeRefund.tenant_id==user.tenant_id,FeeRefund.status=="Completed")) or 0
    collected+=legacy
    return {"invoice_count":invoice_count,"billed_paise":billed,"collected_paise":int(collected),"adjusted_paise":int(adjusted),"refunded_paise":int(refunded),"net_outstanding_paise":billed-int(adjusted)-int(collected)+int(refunded)}

@router.get("/payments/{payment_id}/receipt.pdf")
def official_receipt(payment_id:int,user:User=Depends(require_op("finance.invoices.read")),db:Session=Depends(get_db)):
    payment=db.scalar(select(FeePayment).where(FeePayment.id==payment_id,FeePayment.tenant_id==user.tenant_id));invoice=db.get(FeeInvoice,payment.invoice_id) if payment else None
    if not payment or not invoice or invoice.tenant_id!=user.tenant_id:raise HTTPException(404,"Payment not found")
    if user.role=="Student" and invoice.student_id!=user.id:raise HTTPException(404,"Payment not found")
    if user.role=="Parent / Guardian" and not db.scalar(select(ParentStudentLink.id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.tenant_id==user.tenant_id,ParentStudentLink.parent_user_id==user.id,ParentStudentLink.student_user_id==invoice.student_id,User.tenant_id==user.tenant_id,User.is_active.is_(True),User.role=="Student")):raise HTTPException(404,"Payment not found")
    from io import BytesIO
    from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer
    from reportlab.lib.styles import getSampleStyleSheet
    from fastapi.responses import Response
    buf=BytesIO();styles=getSampleStyleSheet();story=[Paragraph("GAINT Academy — Official Fee Receipt",styles["Title"]),Spacer(1,12),Paragraph(f"Receipt: PAY-{payment.id}",styles["BodyText"]),Paragraph(f"Invoice: {escape(invoice.title)} #{invoice.id}",styles["BodyText"]),Paragraph(f"Amount: INR {payment.amount_paise/100:.2f}",styles["BodyText"]),Paragraph(f"Reference: {escape(payment.reference)}",styles["BodyText"]),Paragraph(f"Method: {payment.method}",styles["BodyText"]),Paragraph(f"Recorded: {payment.created_at.isoformat()}",styles["BodyText"])];SimpleDocTemplate(buf).build(story)
    return Response(buf.getvalue(),media_type="application/pdf",headers={"Content-Disposition":f'attachment; filename="fee-receipt-{payment.id}.pdf"',"Cache-Control":"private, no-store"})

@router.get("/groups")
def finance_groups(user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    return [{"id":g.id,"name":g.name,"academic_year":g.academic_year} for g in db.scalars(select(AcademicGroup).where(AcademicGroup.tenant_id==user.tenant_id).order_by(AcademicGroup.name))]

@router.get("/structure-allocations")
def allocations(user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    return [{"id":x.id,"structure_id":x.structure_id,"group_id":x.group_id} for x in db.scalars(select(FeeGroupAllocation).where(FeeGroupAllocation.tenant_id==user.tenant_id))]

@router.get("/payments")
def payments(user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    return [{"id":x.id,"invoice_id":x.invoice_id,"amount_paise":x.amount_paise,"reference":x.reference,"method":x.method,"status":x.status} for x in db.scalars(select(FeePayment).where(FeePayment.tenant_id==user.tenant_id).order_by(FeePayment.id.desc()).limit(500))]

@router.get("/refunds")
def refunds(user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    return [{"id":x.id,"payment_id":x.payment_id,"amount_paise":x.amount_paise,"reason":x.reason,"status":x.status,"reference":x.reference,"created_by":x.created_by} for x in db.scalars(select(FeeRefund).where(FeeRefund.tenant_id==user.tenant_id).order_by(FeeRefund.id.desc()).limit(500))]

@router.get("/reconcile")
def reconciliation_history(user:User=Depends(require_op("finance.manage")),db:Session=Depends(get_db)):
    return [{"id":x.id,"statement_reference":x.statement_reference,"matched_count":x.matched_count,"unmatched_count":x.unmatched_count,"details":x.details} for x in db.scalars(select(ReconciliationRun).where(ReconciliationRun.tenant_id==user.tenant_id).order_by(ReconciliationRun.id.desc()).limit(100))]
