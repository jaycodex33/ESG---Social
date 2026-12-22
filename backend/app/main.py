"""FastAPI application: SUTAIN 360 ESG Social backend."""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4

from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from . import config
from .auth import get_current_user
from .database import Base, check_connection, engine, get_db
from .models import User
from .routers import auth as auth_router
from .routers import bbo as bbo_router
from .routers import public as public_router
from .routers import social as social_router

app = FastAPI(title="SUTAIN 360 ESG Social API", version="1.0.0")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth_router.router, prefix="/api/auth", tags=["auth"])
app.include_router(social_router.router, prefix="/api/social", tags=["social"])
app.include_router(bbo_router.router, prefix="/api/bbo", tags=["bbo"])
app.include_router(public_router.router, prefix="/api", tags=["public"])

# Static file serving for uploads
UPLOAD_DIR = config.UPLOAD_DIR
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


@app.on_event("startup")
def _startup() -> None:
    ok = check_connection()
    if ok:
        # Import models to register tables, then create_all + seed
        from .database import init_db  # noqa: F401

        init_db()


@app.get("/api/health", tags=["health"])
def health() -> dict[str, Any]:
    return {"status": "ok", "database": config.db_display_name()}


@app.post("/api/upload", tags=["uploads"])
async def upload_file(
    file: UploadFile = File(...),
    module: str | None = Query(default=None),
    db=Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict[str, str]:
    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No file provided")
    content = await file.read()
    if len(content) > config.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File too large (max {config.MAX_UPLOAD_BYTES} bytes)",
        )

    ext = Path(file.filename).suffix
    safe_name = f"{uuid4().hex}{ext}"
    dest = UPLOAD_DIR / safe_name
    dest.write_bytes(content)

    url = f"/uploads/{safe_name}"
    return {"filename": file.filename, "url": url}
