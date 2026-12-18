import datetime as dt
import secrets
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .mailer import send_email
from .models import (
    Audit,
    AuthChallenge,
    Institution,
    PasswordResetToken,
    RefreshToken,
    User,
    UserMfaSetting,
    utcnow,
)
from .security import (
    create_token,
    current_user,
    hash_password,
    secret_digest,
    verify_password,
)

router = APIRouter(prefix="/api/v1/auth", tags=["authentication"])


class LoginIn(BaseModel):
    institution_type: Literal['school', 'college', 'university'] | None = None
    email: str = Field(min_length=3, max_length=180)
    password: str = Field(min_length=1, max_length=72)


class ChallengeIn(BaseModel):
    institution_type: Literal['school', 'college', 'university'] | None = None
    challenge_token: str = Field(min_length=32, max_length=200)
    code: str = Field(pattern=r"^\d{6}$")


class RefreshIn(BaseModel):
    refresh_token: str = Field(min_length=32, max_length=300)


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    token: str = Field(min_length=32, max_length=300)
    new_password: str = Field(min_length=12, max_length=72)


class DisableMfaIn(BaseModel):
    password: str = Field(min_length=1, max_length=72)


def user_payload(user: User, db: Session | None = None) -> dict:
    payload = {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "tenant_id": user.tenant_id,
        "campus_id": user.campus_id,
    }
    institution = db.get(Institution, user.tenant_id) if db else None
    if institution:
        payload["institution"] = {
            "id": institution.id,
            "name": institution.name,
            "kind": institution.kind,
            "institution_type": institution.kind.upper(),
            "academic_year": institution.academic_year,
        }
    return payload


def revoke_refresh_tokens(db: Session, user_id: int) -> None:
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=utcnow())
    )


def issue_session(db: Session, user: User) -> dict:
    raw_refresh = secrets.token_urlsafe(48)
    db.add(RefreshToken(
        user_id=user.id,
        tenant_id=user.tenant_id,
        token_hash=secret_digest(raw_refresh),
        expires_at=utcnow() + dt.timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    ))
    return {
        "access_token": create_token(user),
        "refresh_token": raw_refresh,
        "token_type": "bearer",
        "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        "user": user_payload(user, db),
    }


def create_challenge(db: Session, user: User, purpose: str) -> tuple[str, str]:
    raw_challenge = secrets.token_urlsafe(32)
    code = f"{secrets.randbelow(1_000_000):06d}"
    db.add(AuthChallenge(
        user_id=user.id,
        purpose=purpose,
        challenge_hash=secret_digest(raw_challenge),
        code_hash=secret_digest(f"{raw_challenge}:{code}"),
        expires_at=utcnow() + dt.timedelta(minutes=settings.MFA_CODE_EXPIRE_MINUTES),
    ))
    return raw_challenge, code


def consume_challenge(db: Session, payload: ChallengeIn, purpose: str) -> User:
    row = db.scalar(select(AuthChallenge).where(
        AuthChallenge.challenge_hash == secret_digest(payload.challenge_token),
        AuthChallenge.purpose == purpose,
    ))
    if not row or row.consumed_at or row.expires_at <= utcnow():
        raise HTTPException(401, "Invalid or expired verification challenge")
    if row.attempts >= settings.MFA_MAX_ATTEMPTS:
        raise HTTPException(429, "Verification attempts exceeded")
    if not secrets.compare_digest(
        row.code_hash,
        secret_digest(f"{payload.challenge_token}:{payload.code}"),
    ):
        row.attempts += 1
        db.commit()
        raise HTTPException(401, "Invalid verification code")
    row.consumed_at = utcnow()
    user = db.get(User, row.user_id)
    if not user or not user.is_active:
        raise HTTPException(401, "Account unavailable")
    return user


def validate_login_edition(db: Session, user: User, edition: str | None) -> None:
    if edition is None:
        return  # Existing edition-neutral clients retain their login flow.
    institution = db.get(Institution, user.tenant_id)
    if institution is None or institution.kind.lower() != edition:
        raise HTTPException(403, "Your account is not authorized for this institution type. Please select the correct institution.")


@router.post("/login")
def login(payload: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.strip().lower()))
    if not user or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(401, "Invalid email or password")
    validate_login_edition(db, user, payload.institution_type)
    mfa = db.get(UserMfaSetting, user.id)
    if mfa and mfa.enabled:
        challenge, code = create_challenge(db, user, "LOGIN" if payload.institution_type is None else f"LOGIN_{payload.institution_type.upper()}")
        try:
            send_email(user.email, "GAINT Academy sign-in code", f"Your code is {code}. It expires in {settings.MFA_CODE_EXPIRE_MINUTES} minutes.")
        except RuntimeError as error:
            db.rollback()
            raise HTTPException(503, "Verification email service is unavailable") from error
        db.commit()
        result = {"mfa_required": True, "challenge_token": challenge, "expires_in": settings.MFA_CODE_EXPIRE_MINUTES * 60}
        if settings.AUTH_TEST_MODE:
            result["debug_code"] = code
        return result
    result = issue_session(db, user)
    db.commit()
    return result


@router.post("/mfa/verify")
def verify_mfa(payload: ChallengeIn, db: Session = Depends(get_db)):
    purpose = "LOGIN" if payload.institution_type is None else f"LOGIN_{payload.institution_type.upper()}"
    user = consume_challenge(db, payload, purpose)
    validate_login_edition(db, user, payload.institution_type)
    result = issue_session(db, user)
    db.add(Audit(tenant_id=user.tenant_id, actor=user.email, action="MFA_LOGIN", resource=f"user:{user.id}", details="Email OTP verified"))
    db.commit()
    return result


@router.post("/refresh")
def refresh(payload: RefreshIn, db: Session = Depends(get_db)):
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == secret_digest(payload.refresh_token)))
    if not row or row.revoked_at or row.expires_at <= utcnow():
        raise HTTPException(401, "Invalid or expired refresh token")
    user = db.get(User, row.user_id)
    if not user or not user.is_active or user.tenant_id != row.tenant_id:
        row.revoked_at = utcnow()
        db.commit()
        raise HTTPException(401, "Account unavailable")
    row.revoked_at = utcnow()
    result = issue_session(db, user)
    db.commit()
    return result


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(payload: RefreshIn, db: Session = Depends(get_db)):
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == secret_digest(payload.refresh_token)))
    if row and not row.revoked_at:
        row.revoked_at = utcnow()
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me")
def me(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return user_payload(user, db)




class DeletionRequestIn(BaseModel):
    password: str = Field(min_length=1, max_length=72)
    confirmation: str = Field(pattern=r"^DELETE MY ACCOUNT$")


@router.post("/account/deletion-request", status_code=status.HTTP_202_ACCEPTED)
def request_account_deletion(
    payload: DeletionRequestIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    """Authenticated request, not immediate erasure of regulated school records.

    Access is suspended and all credentials invalidated; a designated institution
    privacy administrator must process retained records under an approved schedule.
    """
    from .tenancy import home_user
    from .tenancy_models import InstitutionMembership
    user = home_user(user)
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(401, "Invalid password")
    admin_membership = db.scalar(select(InstitutionMembership.id).where(
        InstitutionMembership.user_id == user.id,
        InstitutionMembership.role == "Institution Admin",
        InstitutionMembership.is_active.is_(True),
    ).limit(1))
    if user.role == "Institution Admin" or admin_membership is not None:
        raise HTTPException(403, "Institution administrator accounts require verified ownership transfer before deletion")
    user.is_active = False
    user.password_hash = hash_password(secrets.token_urlsafe(48))
    now = utcnow()
    revoke_refresh_tokens(db, user.id)
    for row in db.scalars(select(AuthChallenge).where(AuthChallenge.user_id == user.id, AuthChallenge.consumed_at.is_(None))).all():
        row.consumed_at = now
    for row in db.scalars(select(PasswordResetToken).where(PasswordResetToken.user_id == user.id, PasswordResetToken.consumed_at.is_(None))).all():
        row.consumed_at = now
    db.add(Audit(
        tenant_id=user.tenant_id, actor=user.email,
        action="ACCOUNT_DELETION_REQUEST", resource=f"user:{user.id}",
        details="Identity verified; account disabled; records pending institution retention review",
    ))
    db.commit()
    return {
        "status": "pending_retention_review",
        "access_disabled": True,
        "message": "Account access was disabled. An authorized institution privacy administrator must review retention and erasure obligations.",
    }

class RetentionReviewIn(BaseModel):
    decision: str = Field(pattern=r"^(retain_pending|review_complete)$")
    policy_reference: str = Field(min_length=3, max_length=180)
    rationale: str = Field(min_length=10, max_length=1000)


@router.get("/account/deletion-requests")
def list_deletion_requests(user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.role != "Institution Admin":
        raise HTTPException(403, "Institution administrator required")
    rows = db.scalars(select(Audit).where(
        Audit.tenant_id == user.tenant_id,
        Audit.action == "ACCOUNT_DELETION_REQUEST",
    ).order_by(Audit.id.desc()).limit(100)).all()
    from .account_erasure import case_status, latest_review_decision

    def request_status(request_id: int) -> str:
        erasure = case_status(db, request_id)
        if erasure:
            return f"erasure_{erasure}"
        return "review_recorded" if latest_review_decision(db, user.tenant_id, request_id) else "pending_retention_review"

    return [{"request_id": row.id, "resource": row.resource,
             "requested_at": row.created_at,
             "status": request_status(row.id),
             "review_decision": latest_review_decision(db, user.tenant_id, row.id)} for row in rows]


@router.post("/account/deletion-requests/{request_id}/retention-review")
def record_retention_review(request_id: int, payload: RetentionReviewIn,
                            user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.role != "Institution Admin":
        raise HTTPException(403, "Institution administrator required")
    row = db.scalar(select(Audit).where(
        Audit.id == request_id, Audit.tenant_id == user.tenant_id,
        Audit.action == "ACCOUNT_DELETION_REQUEST",
    ))
    if row is None:
        raise HTTPException(404, "Deletion request not found")
    # A review is evidence of a decision, never evidence of physical erasure.
    import json
    db.add(Audit(tenant_id=user.tenant_id, actor=user.email,
                 action="ACCOUNT_RETENTION_REVIEW",
                 resource=f"deletion-request:{row.id}",
                 details=json.dumps(payload.model_dump(), ensure_ascii=False)))
    db.commit()
    return {"status": "review_recorded", "decision": payload.decision,
            "erasure_verified": False}


@router.post("/password/forgot", status_code=status.HTTP_202_ACCEPTED)
def forgot_password(payload: ForgotPasswordIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.lower(), User.is_active.is_(True)))
    result = {"message": "If the account exists, a recovery email has been sent."}
    if not user:
        return result
    raw_token = secrets.token_urlsafe(48)
    db.add(PasswordResetToken(
        user_id=user.id,
        token_hash=secret_digest(raw_token),
        expires_at=utcnow() + dt.timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES),
    ))
    reset_link = f"{settings.PASSWORD_RESET_URL}?token={raw_token}"
    try:
        send_email(user.email, "Reset your GAINT Academy password", f"Reset your password using this link: {reset_link}\n\nThis link expires in {settings.PASSWORD_RESET_EXPIRE_MINUTES} minutes.")
    except RuntimeError:
        db.rollback()
        return result
    db.commit()
    if settings.AUTH_TEST_MODE:
        result["debug_token"] = raw_token
    return result


@router.post("/password/reset")
def reset_password(payload: ResetPasswordIn, db: Session = Depends(get_db)):
    if len(payload.new_password.encode()) > 72:
        raise HTTPException(422, "Password exceeds 72 bytes")
    row = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == secret_digest(payload.token)))
    if not row or row.consumed_at or row.expires_at <= utcnow():
        raise HTTPException(400, "Invalid or expired reset token")
    user = db.get(User, row.user_id)
    if not user or not user.is_active:
        raise HTTPException(400, "Invalid or expired reset token")
    user.password_hash = hash_password(payload.new_password)
    row.consumed_at = utcnow()
    revoke_refresh_tokens(db, user.id)
    db.add(Audit(tenant_id=user.tenant_id, actor=user.email, action="PASSWORD_RECOVERY", resource=f"user:{user.id}", details="Self-service password reset"))
    db.commit()
    return {"ok": True}


@router.post("/mfa/enroll/start")
def start_mfa_enrollment(user: User = Depends(current_user), db: Session = Depends(get_db)):
    challenge, code = create_challenge(db, user, "MFA_ENROLL")
    try:
        send_email(user.email, "Enable GAINT Academy MFA", f"Your verification code is {code}. It expires in {settings.MFA_CODE_EXPIRE_MINUTES} minutes.")
    except RuntimeError as error:
        db.rollback()
        raise HTTPException(503, "Verification email service is unavailable") from error
    db.commit()
    result = {"challenge_token": challenge, "expires_in": settings.MFA_CODE_EXPIRE_MINUTES * 60}
    if settings.AUTH_TEST_MODE:
        result["debug_code"] = code
    return result


@router.post("/mfa/enroll/confirm")
def confirm_mfa_enrollment(payload: ChallengeIn, db: Session = Depends(get_db)):
    user = consume_challenge(db, payload, "MFA_ENROLL")
    setting = db.get(UserMfaSetting, user.id) or UserMfaSetting(user_id=user.id)
    setting.enabled = True
    db.add(setting)
    db.add(Audit(tenant_id=user.tenant_id, actor=user.email, action="MFA_ENABLE", resource=f"user:{user.id}", details="Email OTP"))
    db.commit()
    return {"enabled": True}


@router.delete("/mfa")
def disable_mfa(payload: DisableMfaIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(401, "Invalid password")
    setting = db.get(UserMfaSetting, user.id) or UserMfaSetting(user_id=user.id)
    setting.enabled = False
    db.add(setting)
    db.add(Audit(tenant_id=user.tenant_id, actor=user.email, action="MFA_DISABLE", resource=f"user:{user.id}", details="Password verified"))
    db.commit()
    return {"enabled": False}
