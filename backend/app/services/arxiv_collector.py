import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from typing import Any
from urllib.parse import quote_plus

import httpx


ARXIV_API_URL = "https://export.arxiv.org/api/query"
ATOM_NS = {
    "atom": "http://www.w3.org/2005/Atom",
    "arxiv": "http://arxiv.org/schemas/atom",
}

CODE_URL_PATTERN = re.compile(
    r"https?://(?:github\.com|huggingface\.co|gitlab\.com)/[A-Za-z0-9_.\-]+/[A-Za-z0-9_.\-]+",
    re.IGNORECASE,
)


def _clean_ws(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip())


def _parse_iso_dt(value: str) -> datetime:
    if not value:
        return datetime.now(timezone.utc)
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return datetime.now(timezone.utc)


def fetch_arxiv_papers(search_query: str, max_results: int = 12) -> list[dict[str, Any]]:
    """Fetch recent autonomous driving frontier papers from arXiv Atom API."""
    query = search_query.strip()
    url = (
        f"{ARXIV_API_URL}?search_query={quote_plus(query)}"
        f"&sortBy=submittedDate&sortOrder=descending&start=0&max_results={max_results}"
    )

    headers = {
        "User-Agent": "DrivePulse-AD-IntelHub/1.0 (Autonomous Driving Research Aggregator)"
    }

    with httpx.Client(timeout=25.0, follow_redirects=True, headers=headers) as client:
        resp = client.get(url)
        resp.raise_for_status()

    root = ET.fromstring(resp.text)
    papers: list[dict[str, Any]] = []

    for entry in root.findall("atom:entry", ATOM_NS):
        entry_id = _clean_ws(entry.findtext("atom:id", "", ATOM_NS))
        title = _clean_ws(entry.findtext("atom:title", "", ATOM_NS))
        summary = _clean_ws(entry.findtext("atom:summary", "", ATOM_NS))
        published_str = _clean_ws(entry.findtext("atom:published", "", ATOM_NS))

        if not title or not entry_id:
            continue

        authors = [
            _clean_ws(a.findtext("atom:name", "", ATOM_NS))
            for a in entry.findall("atom:author", ATOM_NS)
        ]
        author_str = ", ".join([a for a in authors if a][:6])
        if len(authors) > 6:
            author_str += f" 等 ({len(authors)}位作者)"

        arxiv_id = entry_id.split("/abs/")[-1].strip() if "/abs/" in entry_id else entry_id
        pdf_url = ""
        for link in entry.findall("atom:link", ATOM_NS):
            if link.attrib.get("title") == "pdf" or link.attrib.get("type") == "application/pdf":
                pdf_url = link.attrib.get("href", "")
                break
        if not pdf_url and arxiv_id:
            pdf_url = f"https://arxiv.org/pdf/{arxiv_id}.pdf"

        code_match = CODE_URL_PATTERN.search(summary)
        code_url = code_match.group(0).rstrip(".,);") if code_match else ""

        papers.append(
            {
                "title": title,
                "url": entry_id,
                "author": author_str,
                "published_at": _parse_iso_dt(published_str),
                "raw_content": summary,
                "arxiv_id": arxiv_id,
                "pdf_url": pdf_url,
                "code_url": code_url,
                "category": "academic",
                "source_type": "arxiv",
            }
        )

    return papers
