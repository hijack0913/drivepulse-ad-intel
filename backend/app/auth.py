import base64
import hashlib
import hmac
import json
import time
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings

TOKEN_TTL_SECONDS = 7 * 24 * 3600  # 7 days
_bearer_scheme = HTTPBearer(auto_error=False)


def is_auth_enabled() -> bool:
    return bool((settings.admin_password or "").strip())


def _signing_key() -> bytes:
    secret = (settings.admin_token_secret or "").strip()
    if not secret:
        secret = f"drivepulse-auth::{settings.admin_password}"
    return hashlib.sha256(secret.encode("utf-8")).digest()


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    pad = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + pad)


def create_admin_token() -> str:
    payload = {
        "role": "admin",
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(_signing_key(), payload_b64.encode("ascii"), hashlib.sha256).digest()
    return f"{payload_b64}.{_b64url_encode(sig)}"


def verify_admin_token(token: Optional[str]) -> bool:
    if not is_auth_enabled():
        return True
    if not token or "." not in token:
        return False
    try:
        payload_b64, sig_b64 = token.split(".", 1)
        expected_sig = _b64url_encode(
            hmac.new(_signing_key(), payload_b64.encode("ascii"), hashlib.sha256).digest()
        )
        if not hmac.compare_digest(sig_b64, expected_sig):
            return False
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if payload.get("role") != "admin":
            return False
        if int(payload.get("exp", 0)) < int(time.time()):
            return False
        return True
    except Exception:
        return False


def verify_admin_password(password: str) -> bool:
    configured = (settings.admin_password or "").strip()
    if not configured:
        return True
    return hmac.compare_digest(password.strip(), configured)


def check_is_admin(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> bool:
    if not is_auth_enabled():
        return True
    token = creds.credentials if creds else None
    return verify_admin_token(token)


def require_admin(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> bool:
    if not is_auth_enabled():
        return True
    token = creds.credentials if creds else None
    if not verify_admin_token(token):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="需要管理员登录才能执行此操作",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return True
