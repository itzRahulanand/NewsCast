import time
from collections import defaultdict, deque

import httpx
from fastapi import Request

from app.config import get_settings
from app.errors import AppError
from app.services.storage import LocalStorage, get_storage


def http_client(request: Request) -> httpx.AsyncClient:
    return request.app.state.http_client


def storage() -> LocalStorage:
    return get_storage()


class RateLimiter:
    """Sliding-window limit per client IP.

    shortcut: in-memory, so each server instance counts separately; move the counters to
    Redis/Postgres if one instance's limit isn't protective enough.
    """

    def __init__(self, limit: int, window_s: int) -> None:
        self.limit = limit
        self.window_s = window_s
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    def __call__(self, request: Request) -> None:
        key = request.client.host if request.client else "unknown"
        now = time.monotonic()
        hits = self.hits[key]
        while hits and now - hits[0] > self.window_s:
            hits.popleft()
        if len(hits) >= self.limit:
            raise AppError(
                "rate_limited", "You're converting a lot right now. Wait a minute and retry.", 429
            )
        hits.append(now)


settings = get_settings()
convert_rate_limit = RateLimiter(settings.convert_rate_limit, settings.convert_rate_window_s)
