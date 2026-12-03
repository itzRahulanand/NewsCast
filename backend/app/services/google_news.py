"""Turn news.google.com article links into the publisher's URL.

Google News links aren't HTTP redirects: the target is encoded in the article id. Old ids
embed the URL directly in base64; current ids ("AU_yqL…") must be exchanged through the
same internal `batchexecute` call the Google News web app makes, signed with values from
the article page. That call is undocumented, so any failure becomes a clear user error.
"""

import base64
import json
import re
from urllib.parse import urlsplit

import httpx

from app.errors import AppError
from app.services.url_guard import assert_public_url

BATCH_URL = "https://news.google.com/_/DotsSplashUi/data/batchexecute"
ARTICLE_PATH = re.compile(r"^/(?:rss/)?(?:articles|read)/([A-Za-z0-9_-]+)")
EMBEDDED_URL = re.compile(rb"https?://[\x21-\x7e]+")
SIGNATURE = re.compile(r'data-n-a-sg="([^"]+)"')
TIMESTAMP = re.compile(r'data-n-a-ts="([^"]+)"')


def decode_failed() -> AppError:
    return AppError(
        "google_news_unresolved",
        "We couldn't open this Google News link. Open it once and paste the publisher's URL.",
        422,
    )


def article_id(url: str) -> str | None:
    parts = urlsplit(url)
    if (parts.hostname or "").lower() != "news.google.com":
        return None
    match = ARTICLE_PATH.match(parts.path)
    return match.group(1) if match else None


def url_from_legacy_id(gn_id: str) -> str | None:
    try:
        raw = base64.urlsafe_b64decode(gn_id + "=" * (-len(gn_id) % 4))
    except ValueError:
        return None
    match = EMBEDDED_URL.search(raw)
    return match.group(0).decode() if match else None


def batch_payload(gn_id: str, timestamp: str, signature: str) -> str:
    inner = [
        "garturlreq",
        [["X", "X", ["X", "X"], None, None, 1, 1, "US:en", None, 1, None, None, None, None, None, 0, 1],
         "X", "X", 1, [1, 1, 1], 1, 1, None, 0, 0, None, 0],
        gn_id,
        int(timestamp),
        signature,
    ]  # fmt: skip
    return json.dumps([[["Fbv4je", json.dumps(inner), None, "generic"]]])


def parse_batch_response(text: str) -> str | None:
    for block in text.split("\n\n"):
        try:
            rows = json.loads(block)
        except json.JSONDecodeError:
            continue
        for row in rows if isinstance(rows, list) else []:
            if isinstance(row, list) and len(row) > 2 and row[0] == "wrb.fr" and row[2]:
                result = json.loads(row[2])
                if isinstance(result, list) and len(result) > 1 and isinstance(result[1], str):
                    return result[1]
    return None


async def resolve_google_news(url: str, client: httpx.AsyncClient) -> str:
    """Return the publisher URL for a Google News link, or the input unchanged."""
    gn_id = article_id(url)
    if gn_id is None:
        return url
    legacy = url_from_legacy_id(gn_id)
    if legacy and "AU_yqL" not in legacy:
        return legacy
    try:
        # Fixed Google host, so following its own locale redirects is safe here.
        page = await client.get(f"https://news.google.com/articles/{gn_id}", follow_redirects=True)
        signature = SIGNATURE.search(page.text)
        timestamp = TIMESTAMP.search(page.text)
        if not (signature and timestamp):
            raise decode_failed()
        response = await client.post(
            BATCH_URL,
            data={"f.req": batch_payload(gn_id, timestamp.group(1), signature.group(1))},
            headers={"Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"},
        )
        target = parse_batch_response(response.text)
    except (httpx.HTTPError, ValueError) as exc:
        raise decode_failed() from exc
    if not target:
        raise decode_failed()
    return await assert_public_url(target)
