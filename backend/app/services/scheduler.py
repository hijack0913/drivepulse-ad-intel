import json
import logging
from datetime import datetime, timezone

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Article, Source
from app.services.ai_processor import analyze_article, get_runtime_settings
from app.services.arxiv_collector import fetch_arxiv_papers
from app.services.wechat_collector import fetch_rss_feed, fetch_wechat_commercial_api


logger = logging.getLogger("drivepulse.scheduler")
scheduler = BackgroundScheduler(timezone="Asia/Shanghai")
SYNC_JOB_ID = "periodic_source_sync"


def sync_single_source(db: Session, source: Source) -> dict:
    """Sync one configured source, deduplicate by URL, and run AI/heuristic enrichment."""
    added = 0
    skipped = 0
    config = {}
    try:
        config = json.loads(source.config_json or "{}")
    except Exception:
        config = {}

    try:
        if source.source_type == "arxiv":
            max_results = int(config.get("max_results", 10))
            fetched = fetch_arxiv_papers(source.target, max_results=max_results)
        elif source.source_type in ("wechat_rss", "industry_rss"):
            max_items = int(config.get("max_items", 15))
            fetched = fetch_rss_feed(
                feed_url=source.target,
                source_type=source.source_type,
                category=source.category,
                max_items=max_items,
            )
        elif source.source_type == "wechat_api":
            runtime = get_runtime_settings(db)
            endpoint = config.get("endpoint") or runtime.get("wechat_api_endpoint", "")
            api_key = config.get("api_key") or runtime.get("wechat_api_key", "")
            provider = config.get("provider") or runtime.get("wechat_api_provider", "generic_json")
            fetched = fetch_wechat_commercial_api(
                endpoint=endpoint,
                api_key=api_key,
                provider=provider,
                account_target=source.target,
                extra_config=config,
            )
        else:
            raise ValueError(f"不支持的信息源类型: {source.source_type}")

        for item in fetched:
            exists = db.query(Article.id).filter(Article.url == item["url"]).first()
            if exists:
                skipped += 1
                continue

            article = Article(
                source_id=source.id,
                source_name=source.name,
                source_type=item.get("source_type", source.source_type),
                category=item.get("category", source.category),
                title=item["title"],
                url=item["url"],
                author=item.get("author", ""),
                published_at=item.get("published_at") or datetime.now(timezone.utc),
                raw_content=item.get("raw_content", ""),
                arxiv_id=item.get("arxiv_id", ""),
                pdf_url=item.get("pdf_url", ""),
                code_url=item.get("code_url", ""),
            )
            analyze_article(article, db)
            db.add(article)
            added += 1

        source.last_synced_at = datetime.now(timezone.utc)
        source.last_status = f"同步成功：新增 {added} 条，去重跳过 {skipped} 条"
        db.commit()
        return {
            "source_id": source.id,
            "source_name": source.name,
            "added": added,
            "skipped": skipped,
            "status": source.last_status,
        }
    except Exception as exc:
        db.rollback()
        source = db.query(Source).filter(Source.id == source.id).first()
        err_msg = f"同步失败：{str(exc)[:160]}"
        if source:
            source.last_synced_at = datetime.now(timezone.utc)
            source.last_status = err_msg
            db.commit()
        logger.warning("Failed syncing source %s: %s", source.name if source else "?", exc)
        return {
            "source_id": source.id if source else 0,
            "source_name": source.name if source else "未知源",
            "added": 0,
            "skipped": 0,
            "status": err_msg,
        }


def sync_all_sources(db: Session) -> dict:
    sources = db.query(Source).filter(Source.enabled.is_(True)).all()
    results = []
    total_added = 0
    total_skipped = 0
    for src in sources:
        res = sync_single_source(db, src)
        results.append(res)
        total_added += res["added"]
        total_skipped += res["skipped"]
    return {
        "total_added": total_added,
        "total_skipped": total_skipped,
        "results": results,
    }


def _scheduled_sync_job():
    db = SessionLocal()
    try:
        report = sync_all_sources(db)
        logger.info(
            "Scheduled sync finished: +%d added, %d skipped",
            report["total_added"],
            report["total_skipped"],
        )
    except Exception as exc:
        logger.exception("Scheduled sync crashed: %s", exc)
    finally:
        db.close()


def start_scheduler():
    db = SessionLocal()
    try:
        cfg = get_runtime_settings(db)
        minutes = max(5, int(cfg.get("sync_interval_minutes", 60)))
    finally:
        db.close()

    if not scheduler.running:
        scheduler.add_job(
            _scheduled_sync_job,
            trigger="interval",
            minutes=minutes,
            id=SYNC_JOB_ID,
            replace_existing=True,
        )
        scheduler.start()


def reschedule_sync_job(minutes: int):
    interval = max(5, int(minutes))
    if scheduler.running:
        scheduler.add_job(
            _scheduled_sync_job,
            trigger="interval",
            minutes=interval,
            id=SYNC_JOB_ID,
            replace_existing=True,
        )


def shutdown_scheduler():
    if scheduler.running:
        scheduler.shutdown(wait=False)
