import re
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Any, Optional

import feedparser
import httpx
from bs4 import BeautifulSoup


DEFAULT_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
}


def _html_to_clean_text(html: str) -> str:
    if not html:
        return ""
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "noscript", "iframe"]):
        tag.decompose()
    lines = [line.strip() for line in soup.get_text("\n").splitlines()]
    cleaned = "\n".join([ln for ln in lines if ln])
    return re.sub(r"\n{3,}", "\n\n", cleaned).strip()


def _parse_entry_date(entry: Any) -> datetime:
    for key in ("published_parsed", "updated_parsed"):
        st = entry.get(key)
        if st:
            try:
                return datetime(*st[:6], tzinfo=timezone.utc)
            except Exception:
                pass
    for key in ("published", "updated"):
        raw = entry.get(key)
        if raw:
            try:
                dt = parsedate_to_datetime(raw)
                return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
            except Exception:
                try:
                    return datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
                except Exception:
                    pass
    return datetime.now(timezone.utc)


def fetch_rss_feed(
    feed_url: str,
    source_type: str = "wechat_rss",
    category: str = "industry",
    max_items: int = 20,
) -> list[dict[str, Any]]:
    """
    Fetch articles from WeWe-RSS, RSSHub, or standard industry RSS/Atom feeds.
    """
    with httpx.Client(timeout=20.0, follow_redirects=True, headers=DEFAULT_HEADERS) as client:
        resp = client.get(feed_url)
        resp.raise_for_status()
        parsed = feedparser.parse(resp.text)

    items: list[dict[str, Any]] = []
    for entry in parsed.entries[:max_items]:
        title = (entry.get("title") or "").strip()
        link = (entry.get("link") or "").strip()
        if not title or not link:
            continue

        raw_html = ""
        if entry.get("content") and isinstance(entry.content, list):
            raw_html = entry.content[0].get("value", "")
        elif entry.get("summary"):
            raw_html = entry.get("summary", "")

        text = _html_to_clean_text(raw_html)
        author = (entry.get("author") or "").strip()

        items.append(
            {
                "title": title,
                "url": link,
                "author": author,
                "published_at": _parse_entry_date(entry),
                "raw_content": text[:12000],
                "category": category,
                "source_type": source_type,
            }
        )

    return items


def parse_wechat_article_url(
    url: str,
    fallback_source_name: Optional[str] = None,
) -> dict[str, Any]:
    """
    Fetch and parse a single WeChat Official Account article (mp.weixin.qq.com) or generic web article.
    Does not attempt to bypass verification gates; surfaces clear message if WeChat prompts verification.
    """
    with httpx.Client(timeout=20.0, follow_redirects=True, headers=DEFAULT_HEADERS) as client:
        resp = client.get(url)
        resp.raise_for_status()
        html = resp.text

    # Detect WeChat human-verification gate cleanly
    if "环境异常" in html or "去验证" in html or "wappoc_appmsgcaptcha" in html:
        raise ValueError(
            "微信公众号页面触发了微信访问验证，无法自动抓取正文。请在弹窗中直接粘贴标题与正文内容完成入库。"
        )

    soup = BeautifulSoup(html, "html.parser")

    # Title extraction
    title = ""
    title_el = soup.select_one("#activity-name")
    if title_el:
        title = title_el.get_text(strip=True)
    if not title:
        og_title = soup.find("meta", property="og:title")
        if og_title and og_title.get("content"):
            title = og_title["content"].strip()
    if not title and soup.title:
        title = soup.title.get_text(strip=True)

    # Account / Author extraction
    account_name = fallback_source_name or ""
    js_name = soup.select_one("#js_name")
    if js_name and js_name.get_text(strip=True):
        account_name = js_name.get_text(strip=True)
    if not account_name:
        meta_author = soup.find("meta", attrs={"name": "author"})
        if meta_author and meta_author.get("content"):
            account_name = meta_author["content"].strip()
    if not account_name:
        account_name = "微信公众号手动导入"

    # Publish timestamp extraction from WeChat JS var `ct = "1700000000"`
    published_at = datetime.now(timezone.utc)
    ct_match = re.search(r'var\s+ct\s*=\s*["\'](\d{10})["\']', html)
    if ct_match:
        try:
            published_at = datetime.fromtimestamp(int(ct_match.group(1)), tz=timezone.utc)
        except Exception:
            pass

    # Body extraction
    content_el = soup.select_one("#js_content") or soup.find("article") or soup.body
    raw_content = _html_to_clean_text(str(content_el)) if content_el else ""

    if not title:
        raise ValueError("未能从该链接提取到文章标题，请检查链接或使用手动粘贴正文导入。")

    return {
        "title": title,
        "source_name": account_name,
        "author": account_name,
        "url": url.strip(),
        "published_at": published_at,
        "raw_content": raw_content[:15000],
        "category": "industry",
        "source_type": "wechat_manual",
    }


def fetch_wechat_commercial_api(
    endpoint: str,
    api_key: str,
    provider: str,
    account_target: str,
    extra_config: Optional[dict[str, Any]] = None,
) -> list[dict[str, Any]]:
    """
    Adapter for commercial WeChat Official Account data providers:
    - generic_json: GET/POST JSON endpoint returning { data: [...] } or { items: [...] }
    - jizhila (极致了): POST endpoint with key & biz/name parameters
    - newrank (新榜): POST endpoint with Key header & account parameter
    """
    if not endpoint:
        raise ValueError("尚未配置第三方微信商业采集 API 地址（请在「AI与系统设置」中填写）")

    extra_config = extra_config or {}
    headers = dict(DEFAULT_HEADERS)
    provider_l = (provider or "generic_json").lower()

    with httpx.Client(timeout=25.0, follow_redirects=True) as client:
        if provider_l == "jizhila":
            payload = {
                "key": api_key,
                "biz": extra_config.get("biz", account_target),
                "name": account_target,
                "page": 1,
            }
            resp = client.post(endpoint, json=payload, headers=headers)
        elif provider_l == "newrank":
            headers["Key"] = api_key
            payload = {"account": account_target, "page": 1}
            resp = client.post(endpoint, data=payload, headers=headers)
        else:
            if api_key:
                headers["Authorization"] = f"Bearer {api_key}"
            params = {"account": account_target, "limit": extra_config.get("limit", 15)}
            resp = client.get(endpoint, params=params, headers=headers)

        resp.raise_for_status()
        data = resp.json()

    raw_list = []
    if isinstance(data, list):
        raw_list = data
    elif isinstance(data, dict):
        raw_list = data.get("data") or data.get("items") or data.get("articles") or []

    items: list[dict[str, Any]] = []
    for row in raw_list:
        if not isinstance(row, dict):
            continue
        title = str(row.get("title") or row.get("name") or "").strip()
        url = str(row.get("url") or row.get("link") or row.get("content_url") or "").strip()
        if not title or not url:
            continue

        content = str(row.get("content") or row.get("digest") or row.get("summary") or "")
        if "<" in content and ">" in content:
            content = _html_to_clean_text(content)

        pub_raw = row.get("publish_time") or row.get("published_at") or row.get("post_time")
        published_at = datetime.now(timezone.utc)
        if isinstance(pub_raw, (int, float)):
            published_at = datetime.fromtimestamp(int(pub_raw), tz=timezone.utc)
        elif isinstance(pub_raw, str) and pub_raw:
            try:
                published_at = datetime.fromisoformat(pub_raw.replace("Z", "+00:00"))
            except ValueError:
                pass

        items.append(
            {
                "title": title,
                "url": url,
                "author": str(row.get("author") or row.get("account_name") or account_target),
                "published_at": published_at,
                "raw_content": content[:12000],
                "category": "industry",
                "source_type": "wechat_api",
            }
        )

    return items
