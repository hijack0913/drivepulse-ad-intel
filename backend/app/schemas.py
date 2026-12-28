from datetime import datetime
from typing import Any, List, Optional
from pydantic import BaseModel, Field


class SourceCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    source_type: str = Field(..., description="wechat_rss | wechat_api | arxiv | industry_rss")
    target: str = Field(..., min_length=1)
    category: str = Field(default="industry", description="industry | academic")
    description: str = ""
    config: dict[str, Any] = Field(default_factory=dict)
    enabled: bool = True


class SourceUpdate(BaseModel):
    name: Optional[str] = None
    target: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    config: Optional[dict[str, Any]] = None
    enabled: Optional[bool] = None


class SourceOut(BaseModel):
    id: int
    name: str
    source_type: str
    target: str
    category: str
    description: str
    config: dict[str, Any]
    enabled: bool
    last_synced_at: Optional[datetime]
    last_status: str
    created_at: datetime
    article_count: int = 0


class ArticleOut(BaseModel):
    id: int
    source_id: Optional[int]
    source_name: str
    source_type: str
    category: str
    title: str
    translated_title: str
    url: str
    author: str
    published_at: datetime
    raw_content: str
    ai_summary: str
    ai_translation: str
    ai_highlights: List[str]
    tags: List[str]
    relevance_score: int
    ai_processed: bool
    arxiv_id: str
    pdf_url: str
    code_url: str
    is_bookmarked: bool
    is_read: bool
    created_at: datetime


class ArticleListResponse(BaseModel):
    total: int
    items: List[ArticleOut]


class ArticleUpdate(BaseModel):
    is_bookmarked: Optional[bool] = None
    is_read: Optional[bool] = None


class WeChatUrlImportRequest(BaseModel):
    url: str = Field(..., min_length=5)
    source_name: Optional[str] = None
    # Fallback manual paste fields if WeChat gates automated fetch
    manual_title: Optional[str] = None
    manual_content: Optional[str] = None
    run_ai: bool = True


class BriefingGenerateRequest(BaseModel):
    date_str: Optional[str] = None  # YYYY-MM-DD, defaults to today
    days_lookback: int = Field(default=3, ge=1, le=30)
    force_regenerate: bool = True


class BriefingOut(BaseModel):
    id: int
    date_str: str
    title: str
    content_md: str
    article_count: int
    academic_count: int
    industry_count: int
    generated_by: str
    created_at: datetime


class SettingsPayload(BaseModel):
    llm_api_base: Optional[str] = None
    llm_api_key: Optional[str] = None
    llm_model: Optional[str] = None
    sync_interval_minutes: Optional[int] = Field(default=None, ge=5, le=1440)
    wechat_api_endpoint: Optional[str] = None
    wechat_api_key: Optional[str] = None
    wechat_api_provider: Optional[str] = None  # generic_json | jizhila | newrank


class SettingsOut(BaseModel):
    llm_api_base: str
    llm_api_key_masked: str
    llm_configured: bool
    llm_model: str
    sync_interval_minutes: int
    wechat_api_endpoint: str
    wechat_api_key_masked: str
    wechat_api_provider: str


class DashboardStats(BaseModel):
    total_articles: int
    industry_count: int
    academic_count: int
    bookmarked_count: int
    unread_count: int
    active_sources: int
    tag_distribution: dict[str, int]
    latest_briefing_date: Optional[str]


class SyncResultItem(BaseModel):
    source_id: int
    source_name: str
    added: int
    skipped: int
    status: str


class SyncReport(BaseModel):
    total_added: int
    total_skipped: int
    results: List[SyncResultItem]
