import base64
import json

import httpx
import pytest

from app.errors import AppError
from app.services.google_news import (
    article_id,
    parse_batch_response,
    resolve_google_news,
    url_from_legacy_id,
)

NEW_STYLE_ID = "CBMiAU_yqLexample"


def test_article_id_only_matches_google_news() -> None:
    assert article_id("https://news.google.com/rss/articles/CBMiabc?oc=5") == "CBMiabc"
    assert article_id("https://news.google.com/articles/CBMiabc") == "CBMiabc"
    assert article_id("https://example.com/rss/articles/CBMiabc") is None


def test_legacy_ids_embed_the_url() -> None:
    raw = b"\x08\x13\x22\x1ahttps://example.com/story\xd2\x01\x00"
    gn_id = base64.urlsafe_b64encode(raw).decode().rstrip("=")
    assert url_from_legacy_id(gn_id) == "https://example.com/story"


def batch_body(url: str) -> str:
    inner = json.dumps(["garturlreq", url])
    return ")]}'\n\n" + json.dumps([["wrb.fr", "Fbv4je", inner, None, None, None, "generic"]])


def test_parses_batchexecute_response() -> None:
    assert parse_batch_response(batch_body("https://example.com/a")) == "https://example.com/a"
    assert parse_batch_response("garbage") is None


async def test_non_google_urls_pass_through() -> None:
    async with httpx.AsyncClient() as client:
        assert await resolve_google_news("https://example.com/a", client) == "https://example.com/a"


def google_handler(request: httpx.Request) -> httpx.Response:
    if request.method == "GET":
        page = '<c-wiz><div jscontroller="x" data-n-a-sg="SIG" data-n-a-ts="1700000000"></div>'
        return httpx.Response(200, text=page)
    assert b"SIG" in request.content
    return httpx.Response(200, text=batch_body("https://publisher.example.com/story"))


async def test_resolves_new_style_links_via_batchexecute(fake_dns: dict) -> None:
    async with httpx.AsyncClient(transport=httpx.MockTransport(google_handler)) as client:
        url = await resolve_google_news(
            f"https://news.google.com/rss/articles/{NEW_STYLE_ID}", client
        )
    assert url == "https://publisher.example.com/story"


async def test_missing_signature_gives_clear_error() -> None:
    transport = httpx.MockTransport(lambda _: httpx.Response(200, text="<html></html>"))
    async with httpx.AsyncClient(transport=transport) as client:
        with pytest.raises(AppError) as error:
            await resolve_google_news(f"https://news.google.com/articles/{NEW_STYLE_ID}", client)
    assert error.value.code == "google_news_unresolved"
