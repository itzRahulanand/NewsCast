from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, Path
from fastapi.sse import EventSourceResponse

from app.api.deps import convert_rate_limit, http_client, storage
from app.errors import AppError
from app.models.article import ArticlePreview, PreviewRequest
from app.models.conversion import Conversion, ConversionRequest
from app.services import cache
from app.services.conversion import fetch_article, prepare, stream_events
from app.services.storage import LocalStorage

router = APIRouter(tags=["conversions"])
WORDS_PER_MINUTE = 150
ConversionId = Annotated[str, Path(pattern=r"^[0-9a-f]{32}$")]


@router.post(
    "/conversions",
    responses={200: {"content": {"text/event-stream": {}}}},
    dependencies=[Depends(convert_rate_limit)],
    summary="Convert an article URL to speech, streaming progress as server-sent events",
)
async def create_conversion(
    body: ConversionRequest,
    client: Annotated[httpx.AsyncClient, Depends(http_client)],
    store: Annotated[LocalStorage, Depends(storage)],
) -> EventSourceResponse:
    prepared = await prepare(body, client, store)
    return EventSourceResponse(
        stream_events(prepared, store),
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


@router.get("/conversions/{conversion_id}", response_model=Conversion)
async def get_conversion(
    conversion_id: ConversionId, store: Annotated[LocalStorage, Depends(storage)]
) -> Conversion:
    conversion = await cache.load_conversion(store, conversion_id)
    if conversion is None:
        raise AppError("not_found", "We couldn't find that conversion.", 404)
    return conversion


@router.post(
    "/previews",
    dependencies=[Depends(convert_rate_limit)],
    summary="Read an article's title and length without converting it, for the queue",
)
async def create_preview(
    body: PreviewRequest, client: Annotated[httpx.AsyncClient, Depends(http_client)]
) -> ArticlePreview:
    article = await fetch_article(body.url, client)
    minutes = max(1, round(len(article.text.split()) / WORDS_PER_MINUTE))
    return ArticlePreview(**article.model_dump(exclude={"text"}), minutes=minutes)
