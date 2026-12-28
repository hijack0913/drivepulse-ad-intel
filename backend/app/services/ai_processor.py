import json
import re
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.models import AppSetting, Article, DailyBriefing


AD_TRACK_RULES: dict[str, list[str]] = {
    "端到端": ["端到端", "end-to-end", "end to end", "e2e", "uniad", "vad", "fsd", "一段式", "两段式"],
    "VLA": ["vla", "vision-language-action", "视觉语言动作", "vlm", "视觉语言模型", "多模态大模型", "drivevlm", "emmad"],
    "世界模型": ["世界模型", "world model", "world-model", "视频生成", "gaia", "vista", "driveworld", "dreamer", "diffusion driving"],
    "BEV/占用网络": ["bev", "occupancy", "占用网络", "occ", "3d gaussian", "3dgs", "4d radar", "鸟瞰图", "体素"],
    "城市NOA": ["城市noa", "城区noa", "无图", "车位到车位", "nzp", "xngp", "ads", "领航辅助", "城市领航"],
    "算力芯片": ["芯片", "thor", "orin", "征程", "j6", "地平线", "黑芝麻", "英伟达", "nvidia", "算力", "tops", "soc"],
    "量产与法规": ["量产", "定点", "robotaxi", "l3", "l4", "准入", "法规", "上路试点", "工信部", "智驾平权", "出海"],
    "仿真与数据": ["仿真", "闭环", "数据闭环", "世界引擎", "nerf", "gaussian splatting", "carla", "nuplan", "nuscenes", "benchmark"],
}


def get_runtime_settings(db: Session) -> dict[str, Any]:
    rows = {r.key: r.value for r in db.query(AppSetting).all()}
    return {
        "llm_api_base": (rows.get("llm_api_base") or settings.llm_api_base).rstrip("/"),
        "llm_api_key": rows.get("llm_api_key") if "llm_api_key" in rows else settings.llm_api_key,
        "llm_model": rows.get("llm_model") or settings.llm_model,
        "sync_interval_minutes": int(rows.get("sync_interval_minutes") or settings.sync_interval_minutes),
        "wechat_api_endpoint": rows.get("wechat_api_endpoint") if "wechat_api_endpoint" in rows else settings.wechat_api_endpoint,
        "wechat_api_key": rows.get("wechat_api_key") if "wechat_api_key" in rows else settings.wechat_api_key,
        "wechat_api_provider": rows.get("wechat_api_provider") or "generic_json",
    }


def heuristic_analyze(article: Article) -> dict[str, Any]:
    """Local zero-API-key fallback classifier and extractive summarizer."""
    corpus = f"{article.title}\n{article.raw_content}".lower()
    matched_tags: list[str] = []
    hit_count = 0

    for tag, keywords in AD_TRACK_RULES.items():
        hits = sum(1 for kw in keywords if kw in corpus)
        if hits > 0:
            matched_tags.append(tag)
            hit_count += hits

    if not matched_tags:
        matched_tags = ["智驾学术" if article.category == "academic" else "量产与法规"]

    matched_tags = matched_tags[:3]

    # Build concise summary from raw content
    raw = re.sub(r"\s+", " ", (article.raw_content or "").strip())
    if len(raw) > 220:
        summary = raw[:220].rstrip(" ,.;，。；") + "..."
    elif raw:
        summary = raw
    else:
        summary = f"来自 {article.source_name} 的智驾相关资讯：《{article.title}》。"

    # Extract 2-3 key sentences as highlights
    sentences = [s.strip() for s in re.split(r"[。！？.!?]\s*", raw) if len(s.strip()) > 18]
    highlights = sentences[:3] if sentences else [f"核心聚焦领域：{'、'.join(matched_tags)}"]

    score = min(98, 68 + hit_count * 6)
    return {
        "ai_summary": summary,
        "translated_title": article.translated_title or "",
        "ai_translation": article.ai_translation or "",
        "ai_highlights": highlights,
        "tags": matched_tags,
        "relevance_score": score,
    }


def _call_llm_chat(
    api_base: str,
    api_key: str,
    model: str,
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.2,
) -> str:
    url = f"{api_base.rstrip('/')}/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "temperature": temperature,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    with httpx.Client(timeout=60.0) as client:
        resp = client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()

    return data["choices"][0]["message"]["content"].strip()


def _extract_json_block(text: str) -> dict[str, Any]:
    cleaned = text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, re.DOTALL)
    if fence:
        cleaned = fence.group(1)
    else:
        brace = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if brace:
            cleaned = brace.group(0)
    return json.loads(cleaned)


def analyze_article(article: Article, db: Session) -> Article:
    """Enrich an article or paper using configured OpenAI-compatible LLM, with local fallback."""
    cfg = get_runtime_settings(db)
    api_key = (cfg.get("llm_api_key") or "").strip()

    result = None
    used_llm = False

    if api_key:
        allowed_tags = list(AD_TRACK_RULES.keys()) + ["智驾学术"]
        is_academic = article.category == "academic"
        system_prompt = (
            "你是一位资深智能驾驶技术专家与学术情报分析师。"
            "请阅读给定的行业资讯或学术论文，严格输出合法 JSON 对象，不要包含额外解释。"
        )
        user_prompt = f"""
请分析以下{'学术论文' if is_academic else '智驾行业文章'}：
标题：{article.title}
来源：{article.source_name}
正文/摘要：
{(article.raw_content or '')[:4500]}

请返回 JSON，字段如下：
{{
  "translated_title": "{'将英文标题准确翻译为中文；若原标题已是中文则留空字符串' if is_academic else '若原标题为英文则翻译为中文，否则留空字符串'}",
  "ai_summary": "100~160字的高密度中文核心摘要，突出核心结论、技术路线或商业影响",
  "ai_translation": "{'将英文摘要完整流畅地翻译为中文；若正文已是中文则留空字符串' if is_academic else ''}",
  "ai_highlights": ["要点1（具体技术/数据/量产进展）", "要点2", "要点3"],
  "tags": ["从以下标签中选择1~3个最贴切的：{', '.join(allowed_tags)}"],
  "relevance_score": 85
}}
"""
        try:
            raw_reply = _call_llm_chat(
                api_base=cfg["llm_api_base"],
                api_key=api_key,
                model=cfg["llm_model"],
                system_prompt=system_prompt,
                user_prompt=user_prompt,
            )
            parsed = _extract_json_block(raw_reply)
            result = {
                "ai_summary": str(parsed.get("ai_summary") or "").strip(),
                "translated_title": str(parsed.get("translated_title") or "").strip(),
                "ai_translation": str(parsed.get("ai_translation") or "").strip(),
                "ai_highlights": [str(x).strip() for x in (parsed.get("ai_highlights") or []) if str(x).strip()][:5],
                "tags": [str(x).strip() for x in (parsed.get("tags") or []) if str(x).strip()][:4],
                "relevance_score": max(0, min(100, int(parsed.get("relevance_score", 85)))),
            }
            used_llm = True
        except Exception:
            result = None

    if not result:
        result = heuristic_analyze(article)

    article.ai_summary = result["ai_summary"]
    if result.get("translated_title"):
        article.translated_title = result["translated_title"]
    if result.get("ai_translation"):
        article.ai_translation = result["ai_translation"]
    article.ai_highlights_json = json.dumps(result["ai_highlights"], ensure_ascii=False)
    article.tags_json = json.dumps(result["tags"], ensure_ascii=False)
    article.relevance_score = result["relevance_score"]
    article.ai_processed = used_llm
    return article


def generate_daily_briefing(
    db: Session,
    date_str: str | None = None,
    days_lookback: int = 3,
    force_regenerate: bool = True,
) -> DailyBriefing:
    """Generate and persist a structured autonomous driving daily briefing."""
    target_date = date_str or datetime.now().strftime("%Y-%m-%d")

    existing = db.query(DailyBriefing).filter(DailyBriefing.date_str == target_date).first()
    if existing and not force_regenerate:
        return existing

    cutoff = datetime.now(timezone.utc) - timedelta(days=days_lookback)
    recent_articles = (
        db.query(Article)
        .filter(Article.published_at >= cutoff)
        .order_by(Article.relevance_score.desc(), Article.published_at.desc())
        .limit(30)
        .all()
    )
    # Fallback to latest articles if recent window is empty
    if not recent_articles:
        recent_articles = (
            db.query(Article)
            .order_by(Article.published_at.desc())
            .limit(15)
            .all()
        )

    industry_items = [a for a in recent_articles if a.category != "academic"]
    academic_items = [a for a in recent_articles if a.category == "academic"]

    cfg = get_runtime_settings(db)
    api_key = (cfg.get("llm_api_key") or "").strip()
    generated_by = "heuristic"
    content_md = ""

    if api_key and recent_articles:
        digest_input = []
        for idx, a in enumerate(recent_articles[:20], 1):
            tags = ", ".join(json.loads(a.tags_json or "[]"))
            digest_input.append(
                f"[{idx}] ({'学术论文' if a.category == 'academic' else '行业资讯'} | {a.source_name} | 标签: {tags})\n"
                f"标题: {a.translated_title or a.title}\n"
                f"摘要: {a.ai_summary or a.raw_content[:260]}\n"
                f"链接: {a.url}\n"
            )
        system_prompt = (
            "你是智能驾驶行业与学术情报首席编辑。请基于输入素材，撰写一份专业、凝练、可读性强的中文《智驾每日情报简报》（Markdown 格式）。"
        )
        user_prompt = f"""
日期：{target_date}
请基于以下 {len(digest_input)} 条智驾情报，生成结构化 Markdown 简报，必须包含以下四个章节：
1. ## 今日核心速览（3~4条高度浓缩的关键信号）
2. ## 行业与公众号动态（按重点事件提炼，附原文 Markdown 链接）
3. ## 学术前沿精选（聚焦 VLA / 端到端 / 世界模型 / BEV 等论文创新点，附链接）
4. ## 技术演进观察（从工程落地与学术趋势角度给出 2~3 点前瞻研判）

输入素材：
{''.join(digest_input)}
"""
        try:
            content_md = _call_llm_chat(
                api_base=cfg["llm_api_base"],
                api_key=api_key,
                model=cfg["llm_model"],
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                temperature=0.3,
            )
            generated_by = cfg["llm_model"]
        except Exception:
            content_md = ""

    if not content_md:
        # Clean local template briefing
        lines = [
            f"## 今日核心速览",
            "",
            f"本期共聚合 **{len(recent_articles)}** 条智能驾驶重点情报，其中行业与公众号动态 **{len(industry_items)}** 条、学术前沿论文 **{len(academic_items)}** 篇。",
            "",
        ]
        # Top tags summary
        tag_counts: dict[str, int] = {}
        for a in recent_articles:
            for t in json.loads(a.tags_json or "[]"):
                tag_counts[t] = tag_counts.get(t, 0) + 1
        top_tags = sorted(tag_counts.items(), key=lambda x: x[1], reverse=True)[:4]
        if top_tags:
            tag_line = "、".join([f"**{k}**（{v}条）" for k, v in top_tags])
            lines.append(f"- **热点聚焦赛道**：{tag_line}。")
        lines.append(
            "- **提示**：当前使用本地结构化引擎生成；在「AI 与系统设置」中配置 DeepSeek / OpenAI / Gemini API Key 后，可解锁大模型深度研判与论文全量精翻。"
        )
        lines.append("")

        lines.append("## 行业与公众号动态")
        lines.append("")
        if industry_items:
            for a in industry_items[:10]:
                tags = " · ".join(json.loads(a.tags_json or "[]"))
                lines.append(f"### [{a.title}]({a.url})")
                lines.append(f"> 来源：{a.source_name} | 赛道：{tags or '综合'}")
                lines.append("")
                lines.append(a.ai_summary or a.raw_content[:200])
                lines.append("")
        else:
            lines.append("暂无行业动态，请在「源与采集管理」中添加公众号 RSS 或粘贴文章链接。")
            lines.append("")

        lines.append("## 学术前沿精选")
        lines.append("")
        if academic_items:
            for a in academic_items[:10]:
                tags = " · ".join(json.loads(a.tags_json or "[]"))
                display_title = f"{a.translated_title}（{a.title}）" if a.translated_title else a.title
                lines.append(f"### [{display_title}]({a.url})")
                meta = f"> 作者：{a.author or '未知'} | 赛道：{tags or '智驾学术'}"
                if a.code_url:
                    meta += f" | [开源代码]({a.code_url})"
                lines.append(meta)
                lines.append("")
                lines.append(a.ai_summary or a.raw_content[:220])
                lines.append("")
        else:
            lines.append("暂无最新论文，点击顶部「立即同步」即可拉取 arXiv 智驾前沿论文。")
            lines.append("")

        content_md = "\n".join(lines).strip()

    title = f"智驾前沿每日情报简报 · {target_date}"

    if existing:
        existing.title = title
        existing.content_md = content_md
        existing.article_count = len(recent_articles)
        existing.academic_count = len(academic_items)
        existing.industry_count = len(industry_items)
        existing.generated_by = generated_by
        existing.created_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(existing)
        return existing

    briefing = DailyBriefing(
        date_str=target_date,
        title=title,
        content_md=content_md,
        article_count=len(recent_articles),
        academic_count=len(academic_items),
        industry_count=len(industry_items),
        generated_by=generated_by,
    )
    db.add(briefing)
    db.commit()
    db.refresh(briefing)
    return briefing
