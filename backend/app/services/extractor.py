"""Pull clean article text and metadata out of raw HTML."""

import re
from urllib.parse import urlsplit

import lxml.html
import trafilatura
from readability import Document

from app.config import get_settings
from app.errors import AppError
from app.models.article import Article

PAYWALL_MARKER = re.compile(rb'"isAccessibleForFree"\s*:\s*"?(false|False)"?')
BLANK_LINES = re.compile(r"\n\s*\n+")


def extraction_failed() -> AppError:
    return AppError(
        "extraction_failed",
        "We couldn't find the article text on that page. Try the publisher's own link.",
        422,
    )


def readability_text(html: bytes) -> tuple[str, str]:
    doc = Document(html)
    body = lxml.html.fromstring(doc.summary(html_partial=True))
    paragraphs = [p.text_content().strip() for p in body.iter("p", "h2", "h3", "li")]
    return doc.short_title(), "\n".join(p for p in paragraphs if p)


def extract_article(html: bytes, url: str) -> Article:
    settings = get_settings()
    doc = trafilatura.bare_extraction(
        html,
        url=url,
        with_metadata=True,
        include_comments=False,
        include_tables=False,
        favor_precision=True,
    )
    title = (doc.title if doc else None) or ""
    text = (doc.text if doc else None) or ""
    if len(text.split()) < settings.min_article_words:
        fallback_title, fallback_text = readability_text(html)
        if len(fallback_text.split()) > len(text.split()):
            title, text = title or fallback_title, fallback_text

    text = BLANK_LINES.sub("\n", text).strip()
    first_line, _, rest = text.partition("\n")
    if title and first_line.strip() == title.strip():
        text = rest.strip()
    word_count = len(text.split())
    if word_count < settings.min_article_words:
        if PAYWALL_MARKER.search(html):
            raise AppError(
                "paywalled",
                "This article is behind a paywall. Try a free source for the same story.",
                422,
            )
        if word_count == 0:
            raise extraction_failed()
        raise AppError("too_short", "That page has too little text to be worth listening to.", 422)
    if len(text) > settings.max_article_chars:
        raise AppError("too_long", "That article is too long for us to convert right now.", 422)
    if not title:
        raise extraction_failed()

    return Article(
        url=url,
        title=title.strip(),
        source=(doc.sitename if doc else None) or urlsplit(url).hostname or "",
        author=doc.author if doc else None,
        published_at=doc.date if doc else None,
        image_url=doc.image if doc else None,
        language=doc.language if doc else None,
        text=text,
    )
