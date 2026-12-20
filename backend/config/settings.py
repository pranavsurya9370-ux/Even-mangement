import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent

# Load .env from project root first, then allow backend/.env to override
load_dotenv(PROJECT_ROOT / ".env")
load_dotenv(BASE_DIR / ".env", override=True)


def _normalize_db_url(raw_url: str | None) -> str:
    if not raw_url:
        instance_dir = BASE_DIR / "instance"
        instance_dir.mkdir(parents=True, exist_ok=True)
        return f"sqlite:///{(instance_dir / 'event_manager.db').as_posix()}"
    # Normalize postgres:// to postgresql:// for SQLAlchemy 2.x compatibility
    if raw_url.startswith("postgres://"):
        return raw_url.replace("postgres://", "postgresql://", 1)
    # Resolve relative sqlite paths into backend/instance
    if raw_url.startswith("sqlite:///") and not raw_url.startswith("sqlite:////"):
        rel = raw_url[len("sqlite:///"):]
        if rel != ":memory:" and not Path(rel).is_absolute():
            instance_dir = BASE_DIR / "instance"
            instance_dir.mkdir(parents=True, exist_ok=True)
            return f"sqlite:///{(instance_dir / rel).as_posix()}"
    return raw_url


def _resolve_upload_folder(raw_folder: str | None) -> str:
    folder = Path(raw_folder or "uploads")
    if not folder.is_absolute():
        folder = BASE_DIR / folder
    folder.mkdir(parents=True, exist_ok=True)
    return str(folder)


class Config:
    ENV = os.getenv("FLASK_ENV", "development")
    DEBUG = ENV == "development"
    TESTING = False

    SECRET_KEY = os.getenv("SECRET_KEY") or os.urandom(32).hex()
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY") or SECRET_KEY
    JWT_EXPIRES_HOURS = int(os.getenv("JWT_EXPIRES_HOURS", "12"))

    SQLALCHEMY_DATABASE_URI = _normalize_db_url(os.getenv("DATABASE_URL"))
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}

    cors_raw = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    CORS_ORIGINS = [origin.strip() for origin in cors_raw.split(",") if origin.strip()]

    UPLOAD_FOLDER = _resolve_upload_folder(os.getenv("UPLOAD_FOLDER", "uploads"))
    MAX_CONTENT_LENGTH = int(os.getenv("MAX_CONTENT_LENGTH_MB", "5")) * 1024 * 1024
    ALLOWED_IMAGE_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}

    APP_NAME = os.getenv("APP_NAME", "Event Manager")
    INSTITUTION_NAME = os.getenv("INSTITUTION_NAME", "College Event Portal")

    CERTIFICATE_API_KEY = os.getenv("CERTIFICATE_API_KEY", "").strip()


class TestConfig(Config):
    TESTING = True
    DEBUG = False
    SECRET_KEY = "test-secret-key-not-for-production"
    JWT_SECRET_KEY = "test-jwt-secret-key-not-for-production"
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    CERTIFICATE_API_KEY = "test-cert-api-key"
    CORS_ORIGINS = ["*"]
