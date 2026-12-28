import json
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import desc, or_
from sqlalchemy.orm import Session

from app.auth import require_admin
from app.database import get_db
from app.models import Article, DailyBriefing, Source
from app.schemas import (
    ArticleListResponse,
    ArticleOut,
    ArticleUpdate,
    DashboardStats,
    WeChatUrlImportRequest,
)
from app.services.ai_processor import analyze_article
from app.services.wechat_collector import parse_wechat_article_url

router = APIRouter(prefix="/api/articles", tags=["Articles"])


def serialize_article(a: Article) -> ArticleOut:
    try:
        highlights = json.loads(a.ai_highlights_json or "[]")
    except Exception:
        highlights = []
    try:
        tags = json.loads(a.tags_json or "[]")
    except Exception:
        tags = []

    return ArticleOut(
        id=a.id,
        source_id=a.source_id,
        source_name=a.source_name,
        source_type=a.source_type,
        category=a.category,
        title=a.title,
        translated_title=a.translated_title or "",
        url=a.url,
        author=a.author or "",
        published_at=a.published_at,
        raw_content=a.raw_content or "",
        ai_summary=a.ai_summary or "",
        ai_translation=a.ai_translation or "",
        ai_highlights=highlights,
        tags=tags,
        relevance_score=a.relevance_score or 80,
        ai_processed=bool(a.ai_processed),
        arxiv_id=a.arxiv_id or "",
        pdf_url=a.pdf_url or "",
        code_url=a.code_url or "",
        is_bookmarked=bool(a.is_bookmarked),
        is_read=bool(a.is_read),
        created_at=a.created_at,
    )


@router.get("/stats", response_model=DashboardStats)
def get_dashboard_stats(db: Session = Depends(get_db)):
    all_articles = db.query(Article).all()
    tag_dist: dict[str, int] = {}
    industry_count = 0
    academic_count = 0
    bookmarked_count = 0
    unread_count = 0

    for a in all_articles:
        if a.category == "academic":
            academic_count += 1
        else:
            industry_count += 1
        if a.is_bookmarked:
            bookmarked_count += 1
        if not a.is_read:
            unread_count += 1
        try:
            for t in json.loads(a.tags_json or "[]"):
                tag_dist[t] = tag_dist.get(t, 0) + 1
        except Exception:
            pass

    active_sources = db.query(Source).filter(Source.enabled.is_(True)).count()
    latest_briefing = (
        db.query(DailyBriefing).order_by(desc(DailyBriefing.date_str)).first()
    )

    sorted_tags = dict(sorted(tag_dist.items(), key=lambda kv: kv[1], reverse=True))
    return DashboardStats(
        total_articles=len(all_articles),
        industry_count=industry_count,
        academic_count=academic_count,
        bookmarked_count=bookmarked_count,
        unread_count=unread_count,
        active_sources=active_sources,
        tag_distribution=sorted_tags,
        latest_briefing_date=latest_briefing.date_str if latest_briefing else None,
    )


@router.get("", response_model=ArticleListResponse)
def list_articles(
    category: Optional[str] = Query(default=None, description="industry | academic"),
    source_type: Optional[str] = Query(default=None),
    tag: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    bookmarked_only: bool = False,
    unread_only: bool = False,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    q = db.query(Article)
    if category and category != "all":
        q = q.filter(Article.category == category)
    if source_type and source_type != "all":
        q = q.filter(Article.source_type == source_type)
    if bookmarked_only:
        q = q.filter(Article.is_bookmarked.is_(True))
    if unread_only:
        q = q.filter(Article.is_read.is_(False))
    if tag:
        q = q.filter(Article.tags_json.contains(f'"{tag}"'))
    if search and search.strip():
        kw = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Article.title.ilike(kw),
                Article.translated_title.ilike(kw),
                Article.ai_summary.ilike(kw),
                Article.raw_content.ilike(kw),
                Article.source_name.ilike(kw),
                Article.author.ilike(kw),
            )
        )

    total = q.count()
    items = (
        q.order_by(desc(Article.published_at), desc(Article.id))
        .offset(offset)
        .limit(limit)
        .all()
    )
    return ArticleListResponse(
        total=total,
        items=[serialize_article(a) for a in items],
    )


@router.get("/{article_id}", response_model=ArticleOut)
def get_article(article_id: int, db: Session = Depends(get_db)):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="文章不存在")
    return serialize_article(article)


@router.patch("/{article_id}", response_model=ArticleOut, dependencies=[Depends(require_admin)])
def update_article(article_id: int, payload: ArticleUpdate, db: Session = Depends(get_db)):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="文章不存在")
    if payload.is_bookmarked is not None:
        article.is_bookmarked = payload.is_bookmarked
    if payload.is_read is not None:
        article.is_read = payload.is_read
    db.commit()
    db.refresh(article)
    return serialize_article(article)


@router.delete("/{article_id}", dependencies=[Depends(require_admin)])
def delete_article(article_id: int, db: Session = Depends(get_db)):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="文章不存在")
    db.delete(article)
    db.commit()
    return {"ok": True}


@router.post("/{article_id}/analyze", response_model=ArticleOut, dependencies=[Depends(require_admin)])
def reanalyze_article(article_id: int, db: Session = Depends(get_db)):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="文章不存在")
    analyze_article(article, db)
    db.commit()
    db.refresh(article)
    return serialize_article(article)


@router.post("/import-url", response_model=ArticleOut, dependencies=[Depends(require_admin)])
def import_wechat_url(payload: WeChatUrlImportRequest, db: Session = Depends(get_db)):
    clean_url = payload.url.strip()
    existing = db.query(Article).filter(Article.url == clean_url).first()
    if existing:
        return serialize_article(existing)

    # If user provided manual title & content directly (fallback when WeChat gates fetch)
    if payload.manual_title and payload.manual_content:
        parsed = {
            "title": payload.manual_title.strip(),
            "source_name": (payload.source_name or "微信公众号手动导入").strip(),
            "author": (payload.source_name or "微信公众号").strip(),
            "url": clean_url,
            "published_at": datetime.now(timezone.utc),
            "raw_content": payload.manual_content.strip()[:15000],
            "category": "industry",
            "source_type": "wechat_manual",
        }
    else:
        try:
            parsed = parse_wechat_article_url(
                url=clean_url,
                fallback_source_name=payload.source_name,
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    article = Article(
        source_id=None,
        source_name=parsed["source_name"],
        source_type=parsed["source_type"],
        category=parsed["category"],
        title=parsed["title"],
        url=parsed["url"],
        author=parsed["author"],
        published_at=parsed["published_at"],
        raw_content=parsed["raw_content"],
    )
    if payload.run_ai:
        analyze_article(article, db)
    db.add(article)
    db.commit()
    db.refresh(article)
    return serialize_article(article)
