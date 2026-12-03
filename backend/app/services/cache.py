"""Reuse finished conversions for the same article and voice.

The cache key is a hash of the canonical URL, so ids handed to clients stay random and
can't be derived from a URL.
"""

import hashlib

from app.models.conversion import Conversion
from app.services.storage import LocalStorage
from app.services.url_guard import canonicalize


def cache_key(url: str, voice: str, mode: str = "full") -> str:
    return hashlib.sha256(f"{canonicalize(url)}|{voice}|{mode}".encode()).hexdigest()


def meta_path(conversion_id: str) -> str:
    return f"conversions/{conversion_id}/meta.json"


def chunk_path(conversion_id: str, index: int) -> str:
    return f"conversions/{conversion_id}/{index}.mp3"


def full_path(conversion_id: str) -> str:
    return f"conversions/{conversion_id}/full.mp3"


async def load_conversion(storage: LocalStorage, conversion_id: str) -> Conversion | None:
    raw = await storage.get(meta_path(conversion_id))
    return Conversion.model_validate_json(raw) if raw else None


async def find_cached(storage: LocalStorage, keys: list[str]) -> Conversion | None:
    for key in keys:
        conversion_id = await storage.get(f"index/{key}")
        if conversion_id:
            return await load_conversion(storage, conversion_id.decode())
    return None


async def save_conversion(storage: LocalStorage, conversion: Conversion, keys: list[str]) -> None:
    await storage.put(meta_path(conversion.id), conversion.model_dump_json().encode())
    for key in keys:
        await storage.put(f"index/{key}", conversion.id.encode())
