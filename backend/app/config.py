import secrets
from pydantic_settings import BaseSettings
from pydantic import model_validator
from typing import Optional

class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./gaint_academy.db"
    SECRET_KEY: str = secrets.token_hex(32)
    ENABLE_DEMO_SEED: bool = False
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    PASSWORD_RESET_EXPIRE_MINUTES: int = 30
    MFA_CODE_EXPIRE_MINUTES: int = 5
    MFA_MAX_ATTEMPTS: int = 5
    AUTH_TEST_MODE: bool = False
    API_DOCS_ENABLED: bool = True
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USERNAME: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_STARTTLS: bool = True
    SMTP_FROM: str = "no-reply@gaintacademy.com"
    PASSWORD_RESET_URL: str = "http://localhost:5173/reset-password"
    PUSH_DELIVERY_ENABLED: bool = False
    PUSH_PROVIDER_URL: Optional[str] = None
    PUSH_PROVIDER_TOKEN: Optional[str] = None
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    CORS_ORIGIN_REGEX: str = r"^http://(localhost|127\.0\.0\.1):517[3-9]$"
    ALGORITHM: str = "HS256"

    @model_validator(mode="after")
    def validate_security(self):
        if len(self.SECRET_KEY) < 32 or self.SECRET_KEY == "change-this-in-production":
            raise ValueError("SECRET_KEY must be a strong secret of at least 32 characters")
        if self.ACCESS_TOKEN_EXPIRE_MINUTES < 1 or self.REFRESH_TOKEN_EXPIRE_DAYS < 1:
            raise ValueError("Authentication expiry values must be positive")
        if self.PUSH_DELIVERY_ENABLED and not self.PUSH_PROVIDER_URL:
            raise ValueError("PUSH_PROVIDER_URL is required when push delivery is enabled")
        return self

settings = Settings()
