from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.auth import (
    TOKEN_TTL_SECONDS,
    check_is_admin,
    create_admin_token,
    is_auth_enabled,
    verify_admin_password,
)

router = APIRouter(prefix="/api/auth", tags=["Auth"])


class LoginRequest(BaseModel):
    password: str


@router.get("/status")
def auth_status(is_admin: bool = Depends(check_is_admin)):
    return {
        "auth_required": is_auth_enabled(),
        "is_admin": is_admin,
    }


@router.post("/login")
def admin_login(payload: LoginRequest):
    if not is_auth_enabled():
        return {
            "ok": True,
            "auth_required": False,
            "token": "",
            "expires_in": TOKEN_TTL_SECONDS,
        }
    if not verify_admin_password(payload.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="管理员密码错误",
        )
    token = create_admin_token()
    return {
        "ok": True,
        "auth_required": True,
        "token": token,
        "expires_in": TOKEN_TTL_SECONDS,
    }
