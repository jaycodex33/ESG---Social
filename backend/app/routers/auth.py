"""Auth routes: signup, signin, demo signin, me, status."""
from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status as http_status

from .. import config
from ..auth import create_access_token, get_current_user, hash_password, verify_password
from ..database import get_db
from ..models import User
from ..schemas import (
    AuthPayloadOut,
    StatusOut,
    UserOut,
    UserRegisterIn,
    UserSignInIn,
)
from ..database import SessionLocal

router = APIRouter(tags=["auth"])


def _user_out(user: User) -> UserOut:
    return UserOut(
        id=str(user.id),
        fullName=user.full_name,
        email=user.email,
        company=user.company,
        role=user.role,
        sector=user.sector,
        joinedAt=user.joined_at.isoformat() if user.joined_at else None,
        lastLoginAt=user.last_login_at.isoformat() if user.last_login_at else None,
    )


def _auth_payload(user: User, db_session) -> AuthPayloadOut:
    token = create_access_token(str(user.id))
    # Update last login
    user.last_login_at = __import__("datetime").datetime.now(__import__("datetime").timezone.utc)
    db_session.commit()
    return AuthPayloadOut(
        user=_user_out(user),
        accessToken=token,
        tokenType="Bearer",
        database=config.db_display_name(),
    )


@router.post("/signup", response_model=AuthPayloadOut, status_code=http_status.HTTP_201_CREATED)
def signup(payload: UserRegisterIn, db=Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=http_status.HTTP_409_CONFLICT, detail="Email already registered")
    user = User(
        email=payload.email,
        full_name=payload.fullName,
        password_hash=hash_password(payload.password),
        company=payload.company,
        role=payload.role,
        sector=payload.sector,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _auth_payload(user, db)


@router.post("/signin", response_model=AuthPayloadOut)
def signin(payload: UserSignInIn, db=Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=http_status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=http_status.HTTP_401_UNAUTHORIZED, detail="Account is inactive")
    return _auth_payload(user, db)


@router.post("/demo", response_model=AuthPayloadOut)
def demo_signin(db=Depends(get_db)):
    user = db.query(User).filter(User.email == "demo@sustain360.local").first()
    if not user:
        user = User(
            email="demo@sustain360.local",
            full_name="Demo User",
            password_hash=hash_password("demo1234"),
            company="SUSTAIN 360 Demo",
            role="admin",
            sector="manufacturing",
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    return _auth_payload(user, db)


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return _user_out(current_user)


@router.get("/status", response_model=StatusOut)
def status(db=Depends(get_db)):
    registered = db.query(User).count()
    return StatusOut(database=config.db_display_name(), registeredUsers=registered)
