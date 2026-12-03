import secrets
from pydantic_settings import BaseSettings
from pydantic import model_validator

class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./gaint_academy.db"
    SECRET_KEY: str = secrets.token_hex(32)
    ENABLE_DEMO_SEED: bool = False
    ACCESS_TOKEN_EXPIRE_HOURS: int = 8
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    CORS_ORIGIN_REGEX: str = r"^http://(localhost|127\.0\.0\.1):517[3-9]$"
    ALGORITHM: str = "HS256"

    @model_validator(mode="after")
    def validate_security(self):
        if len(self.SECRET_KEY) < 32 or self.SECRET_KEY == "change-this-in-production":
            raise ValueError("SECRET_KEY must be a strong secret of at least 32 characters")
        return self

settings = Settings()
