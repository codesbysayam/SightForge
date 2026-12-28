# ==============================================================================
# config.py - Enterprise System Settings & Environment Schema (Pydantic v2)
# ==============================================================================

from typing import Any, List, Optional

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_PLACEHOLDER_SECRET = "placeholder_secret_key_change_in_production"  # nosec B105 -- non-secret sentinel rejected in production validation
_PLACEHOLDER_DB_PASSWORD = "secure_database_password_here"  # nosec B105 -- non-secret sentinel rejected in production validation


class Settings(BaseSettings):
    """
    Main system configurations validated at startup using Pydantic.
    Loads and maps variables from system environment or a local .env file.
    """
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )

    # Core Application Settings
    APP_NAME: str = "SIGHTFORGE"
    APP_ENV: str = "development"  # development, staging, production
    DEBUG: bool = True
    SECRET_KEY: str = _PLACEHOLDER_SECRET
    API_PREFIX: str = "/api/v1"

    # Network Configuration
    FRONTEND_URL: str = "http://localhost:3000"
    BACKEND_URL: str = "http://localhost:8000"

    # CORS Allowed Origins
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "https://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    # Database Settings
    POSTGRES_USER: str = "visiontrack_admin"
    POSTGRES_PASSWORD: str = _PLACEHOLDER_DB_PASSWORD
    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_DB: str = "visiontrack"
    DATABASE_URL: Optional[str] = None

    # Database Tuning Pools
    DB_POOL_SIZE: int = 20
    DB_MAX_OVERFLOW: int = 10
    DB_POOL_RECYCLE: int = 1800
    DB_POOL_TIMEOUT: int = 30

    # JWT Authentication Setup
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Storage Settings
    STORAGE_PROVIDER: str = "local"  # local, s3, gcs
    STORAGE_BASE_PATH: str = "./data/storage"
    AWS_ACCESS_KEY_ID: Optional[str] = None
    AWS_SECRET_ACCESS_KEY: Optional[str] = None
    AWS_STORAGE_BUCKET_NAME: Optional[str] = None
    AWS_S3_REGION_NAME: str = "us-east-1"

    # AI Engine Bounding Thresholds
    YOLO_MODEL_NAME: str = "yolov8n.pt"
    CV_DEVICE: str = "auto"
    CONFIDENCE_THRESHOLD: float = 0.25
    IOU_THRESHOLD: float = 0.45

    # Logging Settings
    LOG_LEVEL: str = "INFO"
    LOG_TO_FILE: bool = True
    LOG_FILE_PATH: str = "./logs/visiontrack.log"

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def assemble_db_connection(cls, v: Optional[str], info: Any) -> str:
        """Dynamically build postgresql URL if not explicitly supplied."""
        if isinstance(v, str) and v:
            return v

        data = info.data if hasattr(info, "data") else {}
        user = data.get("POSTGRES_USER", "visiontrack_admin")
        pw = data.get("POSTGRES_PASSWORD", _PLACEHOLDER_DB_PASSWORD)
        host = data.get("POSTGRES_HOST", "localhost")
        port = data.get("POSTGRES_PORT", 5432)
        db = data.get("POSTGRES_DB", "visiontrack")

        return f"postgresql+psycopg2://{user}:{pw}@{host}:{port}/{db}"

    @model_validator(mode="after")
    def validate_production_secrets(self) -> "Settings":
        """Prevent production startup with placeholder or weak credentials."""
        if self.APP_ENV.lower() == "production":
            if (
                not self.SECRET_KEY
                or self.SECRET_KEY == _PLACEHOLDER_SECRET
                or len(self.SECRET_KEY) < 32
            ):
                raise ValueError(
                    "Production deployment requires a strong SECRET_KEY (>= 32 characters, not the placeholder)."
                )
            if (
                not self.POSTGRES_PASSWORD
                or self.POSTGRES_PASSWORD == _PLACEHOLDER_DB_PASSWORD
            ):
                raise ValueError(
                    "Production deployment requires a real POSTGRES_PASSWORD (not the placeholder)."
                )
            if self.DATABASE_URL and _PLACEHOLDER_DB_PASSWORD in self.DATABASE_URL:
                raise ValueError(
                    "Production DATABASE_URL must not contain the placeholder database password."
                )
        return self


# Singleton instance of system settings
settings = Settings()
