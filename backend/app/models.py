from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Source(Base):
    __tablename__ = "sources"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    # source_type: wechat_rss | wechat_api | arxiv | industry_rss
    source_type = Column(String(40), nullable=False, index=True)
    # URL for RSS/API or search query string for arXiv
    target = Column(Text, nullable=False)
    # Optional JSON config string (e.g. account biz id, provider name, max_results)
    config_json = Column(Text, default="{}")
    category = Column(String(40), default="industry")  # industry | academic
    description = Column(String(300), default="")
    enabled = Column(Boolean, default=True)
    last_synced_at = Column(DateTime(timezone=True), nullable=True)
    last_status = Column(String(200), default="待同步")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    articles = relationship("Article", back_populates="source")


class Article(Base):
    __tablename__ = "articles"

    id = Column(Integer, primary_key=True, index=True)
    source_id = Column(Integer, ForeignKey("sources.id"), nullable=True, index=True)
    source_name = Column(String(120), nullable=False, index=True)
    # wechat_rss | wechat_manual | wechat_api | arxiv | industry_rss
    source_type = Column(String(40), nullable=False, index=True)
    category = Column(String(40), nullable=False, index=True)  # industry | academic

    title = Column(String(500), nullable=False)
    translated_title = Column(String(500), default="")
    url = Column(String(1000), unique=True, nullable=False, index=True)
    author = Column(String(300), default="")
    published_at = Column(DateTime(timezone=True), default=utcnow, index=True)

    # Raw text / abstract / extracted HTML text
    raw_content = Column(Text, default="")
    # AI enriched fields
    ai_summary = Column(Text, default="")
    ai_translation = Column(Text, default="")  # For arXiv papers
    ai_highlights_json = Column(Text, default="[]")  # JSON array of bullet strings
    tags_json = Column(Text, default="[]")  # JSON array of AD track tags
    relevance_score = Column(Integer, default=80)  # 0-100 relevance score
    ai_processed = Column(Boolean, default=False)

    # Academic extras
    arxiv_id = Column(String(60), default="", index=True)
    pdf_url = Column(String(500), default="")
    code_url = Column(String(500), default="")

    # User state
    is_bookmarked = Column(Boolean, default=False, index=True)
    is_read = Column(Boolean, default=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    source = relationship("Source", back_populates="articles")


class DailyBriefing(Base):
    __tablename__ = "daily_briefings"

    id = Column(Integer, primary_key=True, index=True)
    date_str = Column(String(20), unique=True, nullable=False, index=True)  # YYYY-MM-DD
    title = Column(String(200), nullable=False)
    content_md = Column(Text, nullable=False)
    article_count = Column(Integer, default=0)
    academic_count = Column(Integer, default=0)
    industry_count = Column(Integer, default=0)
    generated_by = Column(String(60), default="heuristic")
    created_at = Column(DateTime(timezone=True), default=utcnow)


class AppSetting(Base):
    __tablename__ = "app_settings"

    key = Column(String(80), primary_key=True)
    value = Column(Text, default="")
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
