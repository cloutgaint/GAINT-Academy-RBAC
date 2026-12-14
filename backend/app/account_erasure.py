"""Account erasure, record-specific anonymization and retention lifecycle.

Flow (home-institution administrator only):
1. User submits a password-confirmed deletion request (auth.request_account_deletion).
2. Administrator records a retention review (auth.record_retention_review).
3. After a ``review_complete`` decision the administrator executes erasure:
   - account identity is anonymized and every credential, device, preference,
     location and profile record is deleted immediately;
   - regulated records (academic, finance, HR, leave, safety and identity
     documents) stay linked only to the pseudonymous account id until
     ``retain_until``.
4. When ``retain_until`` passes, ``process_due`` (run by the scheduled
   ``python -m app.account_erasure`` worker, or inline when retention is zero)
   anonymizes record-specific personal content and completes the case.

Audit rows are never rewritten: they are sealed security evidence governed by
the audit archive retention schedule. Financial amounts and attendance marks
are kept for statutory accounting/academic integrity, pseudonymously.
"""
import datetime as dt
import json
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, String, Text, delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, Session, mapped_column

from .database import Base, SessionLocal, get_db
from .models import (
    AcademicSubmission, Audit, AuthChallenge, NoticeRead, ParentStudentLink,
    PasswordResetToken, PushSubscription, RefreshToken, RoleWorkflow, SosEvent,
    StaffLeave, StudentLeave, StudentLocation, StudentProfile, User,
    UserMfaSetting, utcnow,
)
from .security import current_user, hash_password

ERASED_NAME = "Erased user"
ERASED_TEXT = "[erased]"
MAX_RETENTION_DAYS = 3650


class AccountErasureCase(Base):
    __tablename__ = "account_erasure_cases"
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    request_id: Mapped[int] = mapped_column(unique=True)
    user_id: Mapped[int] = mapped_column(unique=True, index=True)
    status: Mapped[str] = mapped_column(String(30), default="anonymized", index=True)
    policy_reference: Mapped[str] = mapped_column(String(180))
    retain_until: Mapped[dt.datetime] = mapped_column(DateTime, index=True)
    executed_by: Mapped[int] = mapped_column()
    executed_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)
    completed_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    summary: Mapped[str] = mapped_column(Text, default="{}")


def is_erased(db: Session, user_id: int) -> bool:
    return db.scalar(select(AccountErasureCase.id).where(AccountErasureCase.user_id == user_id)) is not None


def case_status(db: Session, request_id: int) -> str | None:
    return db.scalar(select(AccountErasureCase.status).where(AccountErasureCase.request_id == request_id))


def _count(db: Session, statement) -> int:
    return db.execute(statement).rowcount or 0


def anonymize_account(db: Session, user: User) -> dict:
    """Immediate erasure of identity, access and non-regulated personal data."""
    from .communication import Delivery, DeliveryRetry, Preference
    from .community import BirthdayGreeting, CommunityParticipation, CommunityPost
    from .hr_models import Employee
    from .identity_documents import Credential
    from .tenancy_models import ActiveScope, CampusAssignment, InstitutionMembership, PermissionOverride
    from .transport import Allocation, TrackingConsent

    uid = user.id
    user.name = ERASED_NAME
    user.email = f"erased-{uid}-{secrets.token_hex(6)}@erased.invalid"
    user.password_hash = hash_password(secrets.token_urlsafe(48))
    user.is_active = False
    retries = _count(db, delete(DeliveryRetry).where(DeliveryRetry.delivery_id.in_(select(Delivery.id).where(Delivery.user_id == uid))))
    counts = {
        "credentials": sum(_count(db, delete(model).where(model.user_id == uid)) for model in (RefreshToken, AuthChallenge, PasswordResetToken, UserMfaSetting, Credential)),
        "devices": _count(db, delete(PushSubscription).where(PushSubscription.user_id == uid)),
        "preferences": _count(db, delete(Preference).where(Preference.user_id == uid)) + _count(db, delete(NoticeRead).where(NoticeRead.user_id == uid)),
        "deliveries": _count(db, delete(Delivery).where(Delivery.user_id == uid)) + retries,
        "locations": _count(db, delete(StudentLocation).where(StudentLocation.student_user_id == uid)),
        "profile": _count(db, delete(StudentProfile).where(StudentProfile.user_id == uid)),
        "tracking": _count(db, delete(TrackingConsent).where((TrackingConsent.student_id == uid) | (TrackingConsent.actor_id == uid))) + _count(db, delete(Allocation).where(Allocation.student_id == uid)),
        "community": _count(db, update(CommunityPost).where(CommunityPost.user_id == uid).values(body=ERASED_TEXT, removed=True)) + _count(db, delete(CommunityParticipation).where(CommunityParticipation.user_id == uid)) + _count(db, delete(BirthdayGreeting).where((BirthdayGreeting.sender_id == uid) | (BirthdayGreeting.recipient_id == uid))),
        "access": _count(db, delete(ParentStudentLink).where((ParentStudentLink.parent_user_id == uid) | (ParentStudentLink.student_user_id == uid)))
            + _count(db, update(InstitutionMembership).where(InstitutionMembership.user_id == uid).values(is_active=False))
            + _count(db, delete(CampusAssignment).where(CampusAssignment.user_id == uid))
            + _count(db, delete(PermissionOverride).where(PermissionOverride.user_id == uid))
            + _count(db, delete(ActiveScope).where(ActiveScope.user_id == uid)),
        "employment": _count(db, update(Employee).where(Employee.user_id == uid).values(active=False)),
    }
    return counts


def anonymize_retained_records(db: Session, case: AccountErasureCase) -> dict:
    """Record-specific anonymization once the retention period has ended."""
    from .identity_documents import Document, DocumentMetadata, DocumentRenewal

    uid = case.user_id
    documents = select(Document.id).where(Document.owner_id == uid)
    metadata = _count(db, delete(DocumentMetadata).where(DocumentMetadata.document_id.in_(documents)))
    renewals = _count(db, delete(DocumentRenewal).where(DocumentRenewal.replacement_id.in_(documents) | DocumentRenewal.previous_id.in_(documents)))
    counts = {
        "submissions": _count(db, update(AcademicSubmission).where(AcademicSubmission.student_id == uid).values(answer="", feedback="")),
        "leave": _count(db, update(StaffLeave).where(StaffLeave.user_id == uid).values(reason=ERASED_TEXT))
            + _count(db, update(StudentLeave).where((StudentLeave.student_id == uid) | (StudentLeave.parent_id == uid)).values(reason=ERASED_TEXT)),
        "safety": _count(db, update(SosEvent).where(SosEvent.student_user_id == uid).values(message="", latitude=0.0, longitude=0.0)),
        "workflows": _count(db, update(RoleWorkflow).where(RoleWorkflow.subject_user_id == uid).values(details=ERASED_TEXT, data_json="{}")),
        "documents": _count(db, delete(Document).where(Document.owner_id == uid)),
        "document_metadata": metadata + renewals,
    }
    return counts


def complete_case(db: Session, case: AccountErasureCase, now: dt.datetime) -> None:
    counts = anonymize_retained_records(db, case)
    summary = json.loads(case.summary or "{}")
    summary["retained_records"] = counts
    case.summary = json.dumps(summary, sort_keys=True)
    case.status = "completed"
    case.completed_at = now
    db.add(Audit(tenant_id=case.tenant_id, actor="system:retention-lifecycle",
                 action="ACCOUNT_RETENTION_COMPLETED", resource=f"deletion-request:{case.request_id}",
                 details=json.dumps(counts, sort_keys=True)))


def process_due(db: Session, now: dt.datetime | None = None, limit: int = 100) -> int:
    """Complete every case whose retention period has ended. Returns cases processed."""
    now = now or utcnow()
    due = db.scalars(select(AccountErasureCase).where(
        AccountErasureCase.status == "anonymized", AccountErasureCase.retain_until <= now,
    ).order_by(AccountErasureCase.retain_until).limit(limit).with_for_update(skip_locked=True)).all()
    for case in due:
        complete_case(db, case, now)
    db.commit()
    return len(due)


def run_once(factory=SessionLocal) -> int:
    with factory() as db:
        return process_due(db)


router = APIRouter(prefix="/api/v1/auth/account", tags=["account erasure"])


class ErasureIn(BaseModel):
    confirmation: str = Field(pattern=r"^ERASE ACCOUNT DATA$")
    policy_reference: str = Field(min_length=3, max_length=180)
    retention_days: int = Field(ge=0, le=MAX_RETENTION_DAYS)


def latest_review_decision(db: Session, tenant_id: int, request_id: int) -> str | None:
    row = db.scalar(select(Audit.details).where(
        Audit.tenant_id == tenant_id, Audit.action == "ACCOUNT_RETENTION_REVIEW",
        Audit.resource == f"deletion-request:{request_id}",
    ).order_by(Audit.id.desc()).limit(1))
    try:
        return json.loads(row).get("decision") if row else None
    except (ValueError, AttributeError):
        return None


@router.post("/deletion-requests/{request_id}/erasure", status_code=status.HTTP_200_OK)
def execute_erasure(request_id: int, payload: ErasureIn,
                    user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.role != "Institution Admin":
        raise HTTPException(403, "Institution administrator required")
    request = db.scalar(select(Audit).where(
        Audit.id == request_id, Audit.tenant_id == user.tenant_id,
        Audit.action == "ACCOUNT_DELETION_REQUEST",
    ))
    if request is None or not request.resource.startswith("user:") or not request.resource[5:].isdigit():
        raise HTTPException(404, "Deletion request not found")
    if case_status(db, request_id):
        raise HTTPException(409, "Erasure already executed")
    if latest_review_decision(db, user.tenant_id, request_id) != "review_complete":
        raise HTTPException(409, "A completed retention review is required before erasure")
    target = db.scalar(select(User).where(User.id == int(request.resource[5:])).with_for_update())
    # Only the home institution erases the global identity; reactivated accounts withdrew the request.
    if target is None or target.tenant_id != user.tenant_id:
        raise HTTPException(404, "Deletion request not found")
    if target.is_active:
        raise HTTPException(409, "Account was reactivated; a new deletion request is required")
    if target.role == "Institution Admin" or target.id == user.id:
        raise HTTPException(403, "Institution administrator accounts require verified ownership transfer before deletion")
    now = utcnow()
    counts = anonymize_account(db, target)
    case = AccountErasureCase(
        tenant_id=user.tenant_id, request_id=request_id, user_id=target.id,
        policy_reference=payload.policy_reference, executed_by=user.id, executed_at=now,
        retain_until=now + dt.timedelta(days=payload.retention_days),
        summary=json.dumps({"account": counts}, sort_keys=True),
    )
    db.add(case)
    db.add(Audit(tenant_id=user.tenant_id, actor=user.email, action="ACCOUNT_ERASURE_EXECUTED",
                 resource=f"deletion-request:{request_id}",
                 details=json.dumps({"policy_reference": payload.policy_reference,
                                     "retention_days": payload.retention_days, "account": counts}, sort_keys=True)))
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Erasure already executed")
    if payload.retention_days == 0:
        complete_case(db, case, now)
    db.commit()
    return {"status": case.status, "request_id": request_id,
            "retain_until": case.retain_until, "completed_at": case.completed_at,
            "summary": json.loads(case.summary)}


@router.get("/deletion-requests/{request_id}/erasure")
def erasure_status(request_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.role != "Institution Admin":
        raise HTTPException(403, "Institution administrator required")
    case = db.scalar(select(AccountErasureCase).where(
        AccountErasureCase.request_id == request_id, AccountErasureCase.tenant_id == user.tenant_id))
    if case is None:
        raise HTTPException(404, "Erasure not executed")
    return {"status": case.status, "request_id": request_id, "policy_reference": case.policy_reference,
            "executed_at": case.executed_at, "retain_until": case.retain_until,
            "completed_at": case.completed_at, "summary": json.loads(case.summary)}


if __name__ == "__main__":
    import logging
    import time
    logging.basicConfig(level=logging.INFO)
    while True:
        try:
            processed = run_once()
            if processed:
                logging.info("Completed %s account retention case(s)", processed)
        except Exception:
            logging.exception("Account retention lifecycle failed")
        time.sleep(3600)
