"""HTTP fetching that re-validates every redirect hop and caps time and size."""

from dataclasses import dataclass
from urllib.parse import urljoin

import httpx

from app.config import get_settings
from app.errors import AppError
from app.services.url_guard import assert_public_url

MAX_REDIRECTS = 5
REDIRECT_CODES = {301, 302, 303, 307, 308}
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/18.0 Safari/605.1.15"
)


@dataclass(frozen=True)
class FetchedPage:
    url: str
    html: bytes


def new_client() -> httpx.AsyncClient:
    return httpx.AsyncClient(
        follow_redirects=False,
        timeout=get_settings().fetch_timeout_s,
        headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml"},
    )


def status_error(status: int) -> AppError:
    if status in (401, 402, 403, 429, 451):
        return AppError(
            "site_blocked",
            "This site blocks automated reading. Try another source for the same story.",
            502,
        )
    if status in (404, 410):
        return AppError(
            "not_found", "That page doesn't exist anymore. Check the link and try again.", 502
        )
    return AppError(
        "site_error", "The news site had a problem loading this page. Try again shortly.", 502
    )


async def fetch_html(url: str, client: httpx.AsyncClient) -> FetchedPage:
    settings = get_settings()
    for _ in range(MAX_REDIRECTS + 1):
        url = await assert_public_url(url)
        try:
            async with client.stream("GET", url) as response:
                if response.status_code in REDIRECT_CODES and "location" in response.headers:
                    url = urljoin(url, response.headers["location"])
                    continue
                if response.status_code >= 400:
                    raise status_error(response.status_code)
                content_type = response.headers.get("content-type", "")
                if "html" not in content_type:
                    raise AppError(
                        "not_article",
                        "That link isn't a web page. Paste a link to an article.",
                        422,
                    )
                body = bytearray()
                async for part in response.aiter_bytes():
                    body.extend(part)
                    if len(body) > settings.fetch_max_bytes:
                        raise AppError("too_large", "That page is too large to process.", 422)
                return FetchedPage(url=str(response.url), html=bytes(body))
        except httpx.TimeoutException as exc:
            raise AppError(
                "fetch_timeout", "The news site took too long to respond. Try again.", 504
            ) from exc
        except httpx.HTTPError as exc:
            raise AppError(
                "site_error", "We couldn't connect to the news site. Try again shortly.", 502
            ) from exc
    raise AppError("too_many_redirects", "That link redirects too many times.", 422)
