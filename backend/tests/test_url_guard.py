import pytest

from app.errors import AppError
from app.services.url_guard import assert_public_url, canonicalize, is_public_ip


@pytest.mark.parametrize(
    "address",
    [
        "127.0.0.1",
        "10.1.2.3",
        "172.16.0.9",
        "192.168.1.1",
        "169.254.169.254",
        "100.64.0.1",
        "0.0.0.0",  # noqa: S104
        "224.0.0.1",
        "::1",
        "fe80::1",
        "fc00::1",
        "::ffff:127.0.0.1",
    ],
)
def test_private_and_special_addresses_are_not_public(address: str) -> None:
    assert not is_public_ip(address)


@pytest.mark.parametrize("address", ["93.184.215.14", "2606:4700::6810:84e5"])
def test_global_addresses_are_public(address: str) -> None:
    assert is_public_ip(address)


@pytest.mark.parametrize(
    ("url", "code"),
    [
        ("not a url", "invalid_url"),
        ("ftp://example.com/file", "invalid_url"),
        ("javascript:alert(1)", "invalid_url"),
        ("https://user:pass@example.com/", "blocked_host"),
        ("https://example.com:8080/", "blocked_host"),
        ("http://127.0.0.1/admin", "blocked_host"),
        ("http://[::1]/", "blocked_host"),
    ],
)
async def test_rejects_unsafe_urls(url: str, code: str) -> None:
    with pytest.raises(AppError) as error:
        await assert_public_url(url)
    assert error.value.code == code


async def test_rejects_hostname_resolving_to_private_ip(fake_dns: dict) -> None:
    fake_dns["internal.example.com"] = ["93.184.215.14", "10.0.0.7"]
    with pytest.raises(AppError) as error:
        await assert_public_url("https://internal.example.com/")
    assert error.value.code == "blocked_host"


async def test_accepts_public_hostname(fake_dns: dict) -> None:
    assert await assert_public_url("  https://news.example.com/a  ") == "https://news.example.com/a"


def test_canonicalize_strips_tracking_and_normalises() -> None:
    assert (
        canonicalize("HTTPS://News.Example.com/story/?utm_source=x&b=2&a=1&fbclid=z#top")
        == "https://news.example.com/story?a=1&b=2"
    )
