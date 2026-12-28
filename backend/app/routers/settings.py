from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import require_admin
from app.database import get_db
from app.models import AppSetting
from app.schemas import SettingsOut, SettingsPayload
from app.services.ai_processor import _call_llm_chat, get_runtime_settings
from app.services.scheduler import reschedule_sync_job

router = APIRouter(
    prefix="/api/settings",
    tags=["Settings"],
    dependencies=[Depends(require_admin)],
)


def _mask_secret(secret: str) -> str:
    if not secret:
        return ""
    if len(secret) <= 8:
        return "*" * len(secret)
    return f"{secret[:4]}{'*' * (len(secret) - 8)}{secret[-4:]}"


def _upsert_setting(db: Session, key: str, value: str):
    row = db.query(AppSetting).filter(AppSetting.key == key).first()
    if row:
        row.value = value
    else:
        db.add(AppSetting(key=key, value=value))


@router.get("", response_model=SettingsOut)
def read_settings(db: Session = Depends(get_db)):
    cfg = get_runtime_settings(db)
    return SettingsOut(
        llm_api_base=cfg["llm_api_base"],
        llm_api_key_masked=_mask_secret(cfg["llm_api_key"]),
        llm_configured=bool((cfg["llm_api_key"] or "").strip()),
        llm_model=cfg["llm_model"],
        sync_interval_minutes=cfg["sync_interval_minutes"],
        wechat_api_endpoint=cfg["wechat_api_endpoint"],
        wechat_api_key_masked=_mask_secret(cfg["wechat_api_key"]),
        wechat_api_provider=cfg["wechat_api_provider"],
    )


@router.put("", response_model=SettingsOut)
def update_settings(payload: SettingsPayload, db: Session = Depends(get_db)):
    if payload.llm_api_base is not None:
        _upsert_setting(db, "llm_api_base", payload.llm_api_base.strip().rstrip("/"))
    if payload.llm_api_key is not None and not payload.llm_api_key.startswith("****"):
        _upsert_setting(db, "llm_api_key", payload.llm_api_key.strip())
    if payload.llm_model is not None:
        _upsert_setting(db, "llm_model", payload.llm_model.strip())
    if payload.sync_interval_minutes is not None:
        _upsert_setting(db, "sync_interval_minutes", str(payload.sync_interval_minutes))
        reschedule_sync_job(payload.sync_interval_minutes)
    if payload.wechat_api_endpoint is not None:
        _upsert_setting(db, "wechat_api_endpoint", payload.wechat_api_endpoint.strip())
    if payload.wechat_api_key is not None and not payload.wechat_api_key.startswith("****"):
        _upsert_setting(db, "wechat_api_key", payload.wechat_api_key.strip())
    if payload.wechat_api_provider is not None:
        _upsert_setting(db, "wechat_api_provider", payload.wechat_api_provider.strip())

    db.commit()
    return read_settings(db)


@router.post("/test-llm")
def test_llm_connection(db: Session = Depends(get_db)):
    cfg = get_runtime_settings(db)
    api_key = (cfg.get("llm_api_key") or "").strip()
    if not api_key:
        raise HTTPException(status_code=400, detail="请先填写并保存大模型 API Key")
    try:
        reply = _call_llm_chat(
            api_base=cfg["llm_api_base"],
            api_key=api_key,
            model=cfg["llm_model"],
            system_prompt="你是连接测试助手。",
            user_prompt="请仅回复：连接成功",
            temperature=0.0,
        )
        return {"ok": True, "model": cfg["llm_model"], "reply": reply[:120]}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"模型连接失败：{str(exc)[:200]}")
