import hashlib
import secrets
from collections import OrderedDict
from datetime import datetime, timedelta, timezone
from threading import BoundedSemaphore, Lock
from time import monotonic
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from database import Base, get_db

router = APIRouter()
Db = Annotated[Session, Depends(get_db)]
bearer = HTTPBearer(auto_error=False)
password_slots = BoundedSemaphore(2)
attempts = OrderedDict()
attempt_lock = Lock()


def utc_now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    username = Column(String(40), unique=True, nullable=False)
    display_name = Column(String(60), nullable=False)
    password_hash = Column(String(200), nullable=False)
    daily_minutes = Column(Integer, default=30, nullable=False)
    weekly_minutes = Column(Integer, default=150, nullable=False)


class LoginSession(Base):
    __tablename__ = "login_sessions"
    token_hash = Column(String(64), primary_key=True)
    owner_id = Column(ForeignKey("users.id"), nullable=False, index=True)
    expires_at = Column(DateTime, nullable=False, index=True)


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)


class Credentials(Input):
    username: str = Field(pattern=r"^[a-zA-Z0-9_.-]{3,40}$")
    password: str = Field(min_length=12, max_length=128)


class Profile(Input):
    display_name: str = Field(min_length=1, max_length=60, pattern=r"\S")
    daily_minutes: int = Field(ge=1, le=1440)
    weekly_minutes: int = Field(ge=1, le=10080)


class PasswordChange(Input):
    current_password: str = Field(min_length=12, max_length=128)
    new_password: str = Field(min_length=12, max_length=128)


def throttle(request, scope, limit, account=None):
    now = monotonic()
    address = request.client.host if request.client else "local"
    keys = [(scope, "ip", address)]
    if account:
        keys.append((scope, "username", account))
    with attempt_lock:
        for key in keys:
            recent = [value for value in attempts.get(key, []) if now - value < 60]
            if len(recent) >= limit:
                raise HTTPException(429, "请求过于频繁，请稍后重试", headers={"Retry-After": "60"})
            attempts[key] = [*recent, now]
            attempts.move_to_end(key)
        while len(attempts) > 4096:
            attempts.popitem(last=False)


def hash_password(password, salt=None):
    salt = salt if salt is not None else secrets.token_bytes(16)
    if not password_slots.acquire(blocking=False):
        raise HTTPException(429, "认证服务繁忙，请稍后重试")
    try:
        digest = hashlib.scrypt(password.encode(), salt=salt, n=2**17, r=8, p=1, maxmem=256 * 1024**2)
    finally:
        password_slots.release()
    return f"{salt.hex()}:{digest.hex()}"


def verify_password(password, stored=None):
    salt = bytes.fromhex(stored.split(":")[0]) if stored else bytes(16)
    calculated = hash_password(password, salt)
    return bool(stored and secrets.compare_digest(calculated, stored))


def token_digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def profile(user):
    return {"id": user.id, "username": user.username, **Profile.model_validate(user, from_attributes=True).model_dump()}


def new_session(db, user):
    token = secrets.token_urlsafe(32)
    db.execute(delete(LoginSession).where(LoginSession.expires_at <= utc_now()))
    db.add(LoginSession(token_hash=token_digest(token), owner_id=user.id, expires_at=utc_now() + timedelta(hours=12)))
    db.commit()
    return {"token": token, "profile": profile(user)}


def get_login(db: Db, credential: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]):
    if credential and len(credential.credentials) == 43:
        login = db.get(LoginSession, token_digest(credential.credentials))
        if login and login.expires_at > utc_now():
            return login
    raise HTTPException(401, "请登录或重新登录", headers={"WWW-Authenticate": "Bearer"})


Login = Annotated[LoginSession, Depends(get_login)]


def get_user(db: Db, login: Login):
    return db.get(User, login.owner_id)


CurrentUser = Annotated[User, Depends(get_user)]


@router.post("/auth/register", status_code=201)
def register(data: Credentials, request: Request, db: Db):
    throttle(request, "register", 5)
    username = data.username.lower()
    user = User(username=username, display_name=username, password_hash=hash_password(data.password))
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "用户名已被使用") from None
    return new_session(db, user)


@router.post("/auth/login")
def login(data: Credentials, request: Request, db: Db):
    username = data.username.lower()
    throttle(request, "login", 10, username)
    user = db.scalar(select(User).where(User.username == username))
    if not verify_password(data.password, user.password_hash if user else None):
        raise HTTPException(401, "用户名或密码错误")
    return new_session(db, user)


@router.post("/auth/logout", status_code=204)
def logout(db: Db, login: Login):
    db.delete(login)
    db.commit()


@router.get("/profile")
def read_profile(user: CurrentUser):
    return profile(user)


@router.put("/profile")
def update_profile(data: Profile, db: Db, user: CurrentUser):
    for key, value in data.model_dump().items():
        setattr(user, key, value)
    db.commit()
    return profile(user)


@router.put("/profile/password", status_code=204)
def change_password(data: PasswordChange, request: Request, db: Db, user: CurrentUser):
    throttle(request, "password", 5)
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(400, "当前密码错误")
    user.password_hash = hash_password(data.new_password)
    db.execute(delete(LoginSession).where(LoginSession.owner_id == user.id))
    db.commit()
