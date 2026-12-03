"""Validation that keeps user-supplied URLs pointed at the public internet (SSRF protection)."""

import asyncio
import ipaddress
import socket
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from app.errors import AppError

ALLOWED_SCHEMES = {"http", "https"}
ALLOWED_PORTS = {None, 80, 443}
TRACKING_PARAMS = {"fbclid", "gclid", "dclid", "msclkid", "mc_cid", "mc_eid", "ref", "ocid"}


def invalid_url() -> AppError:
    return AppError(
        "invalid_url", "That doesn't look like a web link. Paste the full article URL.", 422
    )


def blocked_host() -> AppError:
    return AppError("blocked_host", "That address isn't a public website.", 422)


def parse_public_url(url: str) -> str:
    """Return the URL stripped of whitespace if its shape is acceptable; raise otherwise."""
    url = url.strip()
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError as exc:
        raise invalid_url() from exc
    if parts.scheme not in ALLOWED_SCHEMES or not parts.hostname:
        raise invalid_url()
    if parts.username or parts.password or port not in ALLOWED_PORTS:
        raise blocked_host()
    return url


def is_public_ip(address: str) -> bool:
    ip = ipaddress.ip_address(address.split("%", 1)[0])
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    return ip.is_global and not ip.is_multicast


async def resolve(host: str) -> list[str]:
    loop = asyncio.get_running_loop()
    try:
        infos = await loop.getaddrinfo(host, None, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise AppError(
            "not_found", "We couldn't find that website. Check the link for typos.", 422
        ) from exc
    return [info[4][0] for info in infos]


async def assert_public_url(url: str) -> str:
    """Raise unless every address the host resolves to is public.

    shortcut: httpx resolves the name again when connecting, so a DNS-rebinding host could
    swap in a private IP between checks; pin the resolved IP in a custom transport if the
    API is ever exposed to untrusted traffic at scale.
    """
    url = parse_public_url(url)
    host = urlsplit(url).hostname or ""
    addresses = await resolve(host)
    if not addresses or not all(is_public_ip(a) for a in addresses):
        raise blocked_host()
    return url


def canonicalize(url: str) -> str:
    """Normalise a URL so the same article maps to the same cache entry."""
    parts = urlsplit(url.strip())
    query = [
        (k, v)
        for k, v in parse_qsl(parts.query, keep_blank_values=True)
        if not k.lower().startswith("utm_") and k.lower() not in TRACKING_PARAMS
    ]
    host = (parts.hostname or "").lower()
    if parts.port and parts.port not in (80, 443):
        host = f"{host}:{parts.port}"
    path = parts.path.rstrip("/") or "/"
    return urlunsplit((parts.scheme.lower(), host, path, urlencode(sorted(query)), ""))
