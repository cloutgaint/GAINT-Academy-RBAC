import hmac
import hashlib
import datetime as dt
from typing import Optional, Iterable
from fastapi import Depends, Header, HTTPException
import jwt
from jwt import InvalidTokenError
import bcrypt
from sqlalchemy.orm import Session
from .config import settings
from .database import get_db
from .models import User


def hash_password(value: str) -> str:
    return bcrypt.hashpw(value.encode()[:72], bcrypt.gensalt()).decode()

def verify_password(value: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(value.encode()[:72], hashed.encode())
    except (ValueError, TypeError):
        return False

def credential_version(user: User) -> str:
    return hmac.new(settings.SECRET_KEY.encode(), user.password_hash.encode(), hashlib.sha256).hexdigest()

def secret_digest(value: str) -> str:
    return hmac.new(settings.SECRET_KEY.encode(), value.encode(), hashlib.sha256).hexdigest()

def create_token(user: User) -> str:
    exp = dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    from .tenancy import token_scope
    tenant, campus, role = token_scope(user)
    return jwt.encode(
        {
            "sub": str(user.id),
            "tenant": tenant,
            "campus": campus,
            "role": role,
            "email": user.email,
            "exp": exp,
            "cv": credential_version(user),
        },
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )

def current_user(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Authentication required")
    try:
        payload = jwt.decode(
            authorization[7:],
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
            options={"require":["exp","sub","cv","tenant","campus","role"]},
        )
        user = db.get(User, int(payload["sub"]))
    except (InvalidTokenError, ValueError, TypeError, KeyError):
        raise HTTPException(401, "Invalid or expired token")
    if not user or not user.is_active:
        raise HTTPException(401, "User not found or inactive")
    if not hmac.compare_digest(str(payload.get("cv","")), credential_version(user)):
        raise HTTPException(401,"Credentials changed; sign in again")
    # Home scope, or a still-authorized institution/campus membership scope.
    from .tenancy import apply_token_scope
    user = apply_token_scope(db, user, payload)
    from .rbac import ROLE_MENUS
    if user.role not in ROLE_MENUS:
        raise HTTPException(403,"Unknown role")
    return user

def require_roles(*roles: str):
    def dep(user: User = Depends(current_user)):
        if user.role not in roles:
            raise HTTPException(403, "You do not have permission for this action")
        return user
    return dep
