import re
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Path, Query
from fastapi.responses import Response

from app.api.deps import storage
from app.errors import AppError
from app.services import cache
from app.services.storage import LocalStorage

router = APIRouter(prefix="/audio", tags=["audio"])
ConversionId = Annotated[str, Path(pattern=r"^[0-9a-f]{32}$")]
RANGE = re.compile(r"^bytes=(\d*)-(\d*)$")
BASE_HEADERS = {
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=86400",
    "X-Robots-Tag": "noindex",
}


def audio_response(data: bytes, range_header: str | None, extra: dict | None = None) -> Response:
    """Serve bytes with HTTP Range support; Safari won't play audio without it."""
    headers = {**BASE_HEADERS, **(extra or {})}
    size = len(data)
    match = RANGE.match(range_header or "")
    if not match or match.groups() == ("", ""):
        return Response(data, media_type="audio/mpeg", headers=headers)
    start_s, end_s = match.groups()
    if start_s:
        start, end = int(start_s), min(int(end_s) if end_s else size - 1, size - 1)
    else:
        start, end = max(size - int(end_s), 0), size - 1
    if start > end or start >= size:
        return Response(status_code=416, headers={**headers, "Content-Range": f"bytes */{size}"})
    headers["Content-Range"] = f"bytes {start}-{end}/{size}"
    return Response(
        data[start : end + 1], status_code=206, media_type="audio/mpeg", headers=headers
    )


def missing_audio() -> AppError:
    return AppError("not_found", "That audio isn't available. Convert the article again.", 404)


@router.get("/{conversion_id}.mp3", summary="Full article audio")
async def full_audio(
    conversion_id: ConversionId,
    store: Annotated[LocalStorage, Depends(storage)],
    range_header: Annotated[str | None, Header(alias="range")] = None,
    download: Annotated[bool, Query()] = False,
) -> Response:
    data = await store.get(cache.full_path(conversion_id))
    if data is None:
        raise missing_audio()
    extra = {}
    if download:
        conversion = await cache.load_conversion(store, conversion_id)
        title = conversion.article.title if conversion else "article"
        filename = re.sub(r"[^A-Za-z0-9]+", "-", title).strip("-")[:80] or "article"
        extra["Content-Disposition"] = f'attachment; filename="{filename}.mp3"'
    return audio_response(data, range_header, extra)


@router.get("/{conversion_id}/{index}.mp3", summary="One chunk of article audio")
async def chunk_audio(
    conversion_id: ConversionId,
    index: Annotated[int, Path(ge=0, le=500)],
    store: Annotated[LocalStorage, Depends(storage)],
    range_header: Annotated[str | None, Header(alias="range")] = None,
) -> Response:
    data = await store.get(cache.chunk_path(conversion_id, index))
    if data is None:
        raise missing_audio()
    return audio_response(data, range_header)
