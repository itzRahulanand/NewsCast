import httpx
import pytest

from app.errors import AppError
from app.services.fetcher import fetch_html

HTML = {"content-type": "text/html; charset=utf-8"}


def client_for(handler) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.MockTransport(handler), follow_redirects=False)


async def test_follows_redirects_to_the_article(fake_dns: dict) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "short.link":
            return httpx.Response(301, headers={"location": "https://news.example.com/story"})
        return httpx.Response(200, headers=HTML, content=b"<html>ok</html>")

    async with client_for(handler) as client:
        page = await fetch_html("https://short.link/abc", client)
    assert page.url == "https://news.example.com/story"
    assert page.html == b"<html>ok</html>"


async def test_redirect_to_private_address_is_blocked(fake_dns: dict) -> None:
    fake_dns["internal.example.com"] = ["10.0.0.5"]

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(302, headers={"location": "http://internal.example.com/secrets"})

    async with client_for(handler) as client:
        with pytest.raises(AppError) as error:
            await fetch_html("https://evil.example.com/", client)
    assert error.value.code == "blocked_host"


@pytest.mark.parametrize(
    ("status", "code"),
    [(403, "site_blocked"), (451, "site_blocked"), (404, "not_found"), (500, "site_error")],
)
async def test_maps_http_errors(fake_dns: dict, status: int, code: str) -> None:
    async with client_for(lambda _: httpx.Response(status)) as client:
        with pytest.raises(AppError) as error:
            await fetch_html("https://news.example.com/", client)
    assert error.value.code == code


async def test_rejects_non_html(fake_dns: dict) -> None:
    response = httpx.Response(200, headers={"content-type": "application/pdf"}, content=b"%PDF")
    async with client_for(lambda _: response) as client:
        with pytest.raises(AppError) as error:
            await fetch_html("https://news.example.com/report.pdf", client)
    assert error.value.code == "not_article"


async def test_stops_reading_oversized_pages(
    fake_dns: dict, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        "app.services.fetcher.get_settings", lambda: type("S", (), {"fetch_max_bytes": 10})()
    )
    response = httpx.Response(200, headers=HTML, content=b"x" * 100)
    async with client_for(lambda _: response) as client:
        with pytest.raises(AppError) as error:
            await fetch_html("https://news.example.com/", client)
    assert error.value.code == "too_large"


async def test_timeout_has_its_own_error(fake_dns: dict) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow", request=request)

    async with client_for(handler) as client:
        with pytest.raises(AppError) as error:
            await fetch_html("https://news.example.com/", client)
    assert error.value.code == "fetch_timeout"
    assert error.value.status == 504


async def test_too_many_redirects(fake_dns: dict) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(302, headers={"location": "https://news.example.com/loop"})

    async with client_for(handler) as client:
        with pytest.raises(AppError) as error:
            await fetch_html("https://news.example.com/", client)
    assert error.value.code == "too_many_redirects"
