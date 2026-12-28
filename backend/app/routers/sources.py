import json
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.auth import check_is_admin, require_admin
from app.database import get_db
from app.models import Article, Source
from app.schemas import SourceCreate, SourceOut, SourceUpdate, SyncReport, SyncResultItem
from app.services.scheduler import sync_all_sources, sync_single_source

router = APIRouter(prefix="/api/sources", tags=["Sources"])


def serialize_source(src: Source, article_count: int = 0, redact_secrets: bool = False) -> SourceOut:
    try:
        cfg = json.loads(src.config_json or "{}")
    except Exception:
        cfg = {}
    if redact_secrets and isinstance(cfg, dict):
        cfg = {k: ("***" if "key" in k.lower() or "token" in k.lower() else v) for k, v in cfg.items()}
    return SourceOut(
        id=src.id,
        name=src.name,
        source_type=src.source_type,
        target=src.target,
        category=src.category,
        description=src.description or "",
        config=cfg,
        enabled=bool(src.enabled),
        last_synced_at=src.last_synced_at,
        last_status=src.last_status or "待同步",
        created_at=src.created_at,
        article_count=article_count,
    )


@router.get("", response_model=List[SourceOut])
def list_sources(
    is_admin: bool = Depends(check_is_admin),
    db: Session = Depends(get_db),
):
    sources = db.query(Source).order_by(Source.id.asc()).all()
    counts = dict(
        db.query(Article.source_id, func.count(Article.id))
        .group_by(Article.source_id)
        .all()
    )
    return [serialize_source(s, counts.get(s.id, 0), redact_secrets=not is_admin) for s in sources]


@router.post("", response_model=SourceOut, dependencies=[Depends(require_admin)])
def create_source(payload: SourceCreate, db: Session = Depends(get_db)):
    src = Source(
        name=payload.name.strip(),
        source_type=payload.source_type.strip(),
        target=payload.target.strip(),
        category=payload.category.strip(),
        description=payload.description.strip(),
        config_json=json.dumps(payload.config or {}, ensure_ascii=False),
        enabled=payload.enabled,
        last_status="已创建，等待首次同步",
    )
    db.add(src)
    db.commit()
    db.refresh(src)
    return serialize_source(src, 0)


@router.patch("/{source_id}", response_model=SourceOut, dependencies=[Depends(require_admin)])
def update_source(source_id: int, payload: SourceUpdate, db: Session = Depends(get_db)):
    src = db.query(Source).filter(Source.id == source_id).first()
    if not src:
        raise HTTPException(status_code=404, detail="信息源不存在")

    if payload.name is not None:
        src.name = payload.name.strip()
    if payload.target is not None:
        src.target = payload.target.strip()
    if payload.category is not None:
        src.category = payload.category.strip()
    if payload.description is not None:
        src.description = payload.description.strip()
    if payload.config is not None:
        src.config_json = json.dumps(payload.config, ensure_ascii=False)
    if payload.enabled is not None:
        src.enabled = payload.enabled

    db.commit()
    db.refresh(src)
    cnt = db.query(Article).filter(Article.source_id == src.id).count()
    return serialize_source(src, cnt)


@router.delete("/{source_id}", dependencies=[Depends(require_admin)])
def delete_source(source_id: int, db: Session = Depends(get_db)):
    src = db.query(Source).filter(Source.id == source_id).first()
    if not src:
        raise HTTPException(status_code=404, detail="信息源不存在")
    db.query(Article).filter(Article.source_id == src.id).update({Article.source_id: None})
    db.delete(src)
    db.commit()
    return {"ok": True}


@router.post("/{source_id}/sync", response_model=SyncResultItem, dependencies=[Depends(require_admin)])
def trigger_single_sync(source_id: int, db: Session = Depends(get_db)):
    src = db.query(Source).filter(Source.id == source_id).first()
    if not src:
        raise HTTPException(status_code=404, detail="信息源不存在")
    result = sync_single_source(db, src)
    return SyncResultItem(**result)


@router.post("/sync-all", response_model=SyncReport, dependencies=[Depends(require_admin)])
def trigger_all_sync(db: Session = Depends(get_db)):
    report = sync_all_sources(db)
    return SyncReport(
        total_added=report["total_added"],
        total_skipped=report["total_skipped"],
        results=[SyncResultItem(**r) for r in report["results"]],
    )
