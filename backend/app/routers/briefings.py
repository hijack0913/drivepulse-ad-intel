from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.auth import require_admin
from app.database import get_db
from app.models import DailyBriefing
from app.schemas import BriefingGenerateRequest, BriefingOut
from app.services.ai_processor import generate_daily_briefing

router = APIRouter(prefix="/api/briefings", tags=["Briefings"])


def serialize_briefing(b: DailyBriefing) -> BriefingOut:
    return BriefingOut(
        id=b.id,
        date_str=b.date_str,
        title=b.title,
        content_md=b.content_md,
        article_count=b.article_count,
        academic_count=b.academic_count,
        industry_count=b.industry_count,
        generated_by=b.generated_by,
        created_at=b.created_at,
    )


@router.get("", response_model=List[BriefingOut])
def list_briefings(db: Session = Depends(get_db)):
    rows = db.query(DailyBriefing).order_by(desc(DailyBriefing.date_str)).limit(30).all()
    return [serialize_briefing(r) for r in rows]


@router.get("/{date_str}", response_model=BriefingOut)
def get_briefing(date_str: str, db: Session = Depends(get_db)):
    row = db.query(DailyBriefing).filter(DailyBriefing.date_str == date_str).first()
    if not row:
        raise HTTPException(status_code=404, detail="该日期简报尚未生成")
    return serialize_briefing(row)


@router.post("/generate", response_model=BriefingOut, dependencies=[Depends(require_admin)])
def create_or_regenerate_briefing(
    payload: BriefingGenerateRequest,
    db: Session = Depends(get_db),
):
    briefing = generate_daily_briefing(
        db=db,
        date_str=payload.date_str,
        days_lookback=payload.days_lookback,
        force_regenerate=payload.force_regenerate,
    )
    return serialize_briefing(briefing)
