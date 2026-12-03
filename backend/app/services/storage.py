"""Blob storage for audio and conversion metadata.

Local disk for development; a Supabase Storage class with the same two methods replaces it
when Supabase is configured.
"""

import asyncio
from pathlib import Path

from app.config import get_settings


class LocalStorage:
    def __init__(self, root: Path) -> None:
        self.root = root

    async def put(self, path: str, data: bytes) -> None:
        target = self.root / path
        await asyncio.to_thread(target.parent.mkdir, parents=True, exist_ok=True)
        await asyncio.to_thread(target.write_bytes, data)

    async def get(self, path: str) -> bytes | None:
        target = self.root / path
        try:
            return await asyncio.to_thread(target.read_bytes)
        except FileNotFoundError:
            return None


def get_storage() -> LocalStorage:
    return LocalStorage(get_settings().local_storage_dir)
