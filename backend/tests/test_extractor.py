from pathlib import Path

import pytest

from app.errors import AppError
from app.services.extractor import extract_article

ARTICLE_HTML = (Path(__file__).parent / "fixtures" / "article.html").read_bytes()
URL = "https://coastal-ledger.example/news/tidal-power"


def test_extracts_body_and_metadata() -> None:
    article = extract_article(ARTICLE_HTML, URL)
    assert article.title == "Harbour town opens tidal power plant"
    assert article.source == "The Coastal Ledger"
    assert article.author == "Priya Raman"
    assert article.published_at == "2026-11-30"
    assert article.image_url == "https://cdn.coastal-ledger.example/tidal.jpg"
    assert article.text.startswith("The small harbour town of Kelvinmouth")
    assert "Subscribe today" not in article.text
    assert "First comment" not in article.text
    assert "Sport" not in article.text


def test_short_pages_are_rejected() -> None:
    html = b"<html><head><title>Hi</title></head><body><p>Just a short note.</p></body></html>"
    with pytest.raises(AppError) as error:
        extract_article(html, URL)
    assert error.value.code in {"too_short", "extraction_failed"}


def test_paywalled_pages_are_identified() -> None:
    html = (
        b'<html><head><title>Big story</title><script type="application/ld+json">'
        b'{"@type": "NewsArticle", "isAccessibleForFree": false}</script></head>'
        b"<body><article><p>Subscribers can read the rest of this story.</p></article></body></html>"
    )
    with pytest.raises(AppError) as error:
        extract_article(html, URL)
    assert error.value.code == "paywalled"


def test_overlong_articles_are_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.config import Settings

    monkeypatch.setattr(
        "app.services.extractor.get_settings", lambda: Settings(max_article_chars=500)
    )
    with pytest.raises(AppError) as error:
        extract_article(ARTICLE_HTML, URL)
    assert error.value.code == "too_long"
