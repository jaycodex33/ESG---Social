"""Application configuration.

All credentials/settings are read from environment variables (loaded from .env).
No credentials are hardcoded in source. If DATABASE_URL / SECRET_KEY are missing
the app fails fast with a clear message.
"""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


def _require(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(
            f"Missing required environment variable '{name}'. "
            f"Create '{BACKEND_DIR / '.env'}' from '.env.example' and set it."
        )
    return value


def _bool(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


# Database — read from env only. Never hardcode credentials in source.
DATABASE_URL: str = os.getenv("DATABASE_URL") or _require("DATABASE_URL")

# JWT
SECRET_KEY: str = os.getenv("SECRET_KEY") or _require("SECRET_KEY")
ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "720"))

# Files
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BACKEND_DIR / "uploads")))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(25 * 1024 * 1024)))  # 25 MB

# CORS
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
    ).split(",")
    if o.strip()
]

# Debug
DEBUG: bool = _bool("DEBUG", False)


# OpenRouter Vision AI — read from env only. Never hardcode API keys.
OPENROUTER_API_KEY: str = os.getenv("OPENROUTER_API_KEY", "")
OPENROUTER_BASE_URL: str = os.getenv("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1")
OPENROUTER_MODEL: str = os.getenv("OPENROUTER_MODEL", "google/gemini-2.5-flash-preview")


def db_display_name() -> str:
    """Safe, non-secret identifier of the target database (no credentials)."""
    try:
        # postgresql+psycopg2://user:pass@host:port/dbname
        without_scheme = DATABASE_URL.split("://", 1)[-1]
        host_part = without_scheme.split("/", 1)[0]
        dbname = without_scheme.split("/", 1)[1] if "/" in without_scheme else ""
        return dbname or "postgres"
    except Exception:  # pragma: no cover
        return "postgres"
