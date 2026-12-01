import re
import secrets

from fastapi import APIRouter, Depends, HTTPException
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, get_current_user, hash_password, verify_password
from app.database.connection import get_db
from app.database.models import User
from app.database.schemas import GoogleLoginRequest, Token, UserCreate, UserOut

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/register", response_model=UserOut, status_code=201)
def register(body: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(User.username == body.username).first():
        raise HTTPException(409, "Username already taken")
    u = User(username=body.username, email=body.email, hashed_password=hash_password(body.password), role="analyst")
    db.add(u); db.commit()
    return u


@router.post("/login", response_model=Token)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    u = db.query(User).filter(User.username == form.username).first()
    if not u or not u.is_active or not verify_password(form.password, u.hashed_password):
        raise HTTPException(401, "Incorrect username or password")
    return Token(access_token=create_access_token(u.username), user=UserOut.model_validate(u))


@router.get("/google/config")
def google_config():
    return {"enabled": bool(settings.GOOGLE_CLIENT_ID), "client_id": settings.GOOGLE_CLIENT_ID}


@router.post("/google", response_model=Token)
def google_login(body: GoogleLoginRequest, db: Session = Depends(get_db)):
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(503, "Google sign-in is not configured. Set GOOGLE_CLIENT_ID in .env.")
    try:
        claims = id_token.verify_oauth2_token(
            body.credential, google_requests.Request(), settings.GOOGLE_CLIENT_ID
        )
    except ValueError:
        raise HTTPException(401, "Invalid Google sign-in credential")

    email = claims.get("email")
    if not email or not claims.get("email_verified"):
        raise HTTPException(401, "Google account must have a verified email address")

    user = db.query(User).filter(User.email == email).first()
    if not user:
        base = re.sub(r"[^A-Za-z0-9_.-]", "_", email.split("@", 1)[0])[:56] or "google_user"
        username = base
        while db.query(User).filter(User.username == username).first():
            username = f"{base}_{secrets.token_hex(3)}"
        user = User(
            username=username,
            email=email,
            hashed_password=hash_password(secrets.token_urlsafe(32)),
            role="analyst",
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    if not user.is_active:
        raise HTTPException(403, "User account is inactive")
    return Token(access_token=create_access_token(user.username), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user
