"""Orchestrates URL → article → chunked speech, streamed as server-sent events.

Everything that can fail with a clear user error (bad URL, blocked site, no article) runs in
`prepare` before the response starts, so those failures get real HTTP status codes. Only
speech synthesis happens inside the stream; its failures arrive as an `error` event.
"""

import asyncio
import json
import uuid
from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import UTC, datetime

import httpx
from fastapi.sse import format_sse_event

from app.config import get_settings
from app.errors import AppError
from app.models.article import Article, ArticleMeta
from app.models.conversion import ChunkInfo, Conversion, ConversionRequest
from app.services import cache, summarizer, tts
from app.services.chunker import group_into_chunks, paragraph_starts, split_sentences
from app.services.extractor import extract_article
from app.services.fetcher import fetch_html
from app.services.google_news import resolve_google_news
from app.services.storage import LocalStorage
from app.services.url_guard import assert_public_url
from app.services.voices import VOICES

API_PREFIX = "/api/v1"


async def fetch_article(url: str, client: httpx.AsyncClient) -> Article:
    url = await resolve_google_news(await assert_public_url(url), client)
    page = await fetch_html(url, client)
    return extract_article(page.html, page.url)


@dataclass
class Prepared:
    conversion: Conversion
    chunks: list[list[int]]
    cache_keys: list[str]
    cached: bool


async def prepare(
    request: ConversionRequest, client: httpx.AsyncClient, storage: LocalStorage
) -> Prepared:
    if request.mode == "summary" and not get_settings().anthropic_api_key:
        raise AppError("quick_listen_off", "Quick listen isn't available on this server.", 400)
    url = await assert_public_url(request.url)
    keys = [cache.cache_key(url, request.voice, request.mode)]
    if cached := await cache.find_cached(storage, keys):
        return Prepared(cached, [], keys, cached=True)

    url = await resolve_google_news(url, client)
    page = await fetch_html(url, client)
    final_key = cache.cache_key(page.url, request.voice, request.mode)
    if final_key not in keys:
        keys.append(final_key)
        if cached := await cache.find_cached(storage, [final_key]):
            await cache.save_conversion(storage, cached, keys)
            return Prepared(cached, [], keys, cached=True)

    article = extract_article(page.html, page.url)
    if request.mode == "summary":
        voice = next(v for v in VOICES if v.id == request.voice)
        article.text = await summarizer.summarize(article, voice)
    sentences = split_sentences(article.text)
    conversion_id = uuid.uuid4().hex
    conversion = Conversion(
        id=conversion_id,
        voice=request.voice,
        mode=request.mode,
        article=ArticleMeta.model_validate(article.model_dump(exclude={"text"})),
        sentences=sentences,
        paragraph_starts=paragraph_starts(article.text),
        download_url=f"{API_PREFIX}/audio/{conversion_id}.mp3",
        created_at=datetime.now(UTC),
    )
    return Prepared(conversion, group_into_chunks(sentences), keys, cached=False)


def sse(event: str, payload: object) -> bytes:
    return format_sse_event(event=event, data_str=json.dumps(payload, default=str))


def article_payload(conversion: Conversion, total_chunks: int) -> dict:
    return {
        "id": conversion.id,
        "voice": conversion.voice,
        "mode": conversion.mode,
        "article": conversion.article.model_dump(),
        "sentences": conversion.sentences,
        "paragraph_starts": conversion.paragraph_starts,
        "total_chunks": total_chunks,
    }


async def replay_cached(conversion: Conversion) -> AsyncIterator[bytes]:
    yield sse("article", article_payload(conversion, len(conversion.chunks)))
    for chunk in conversion.chunks:
        yield sse("chunk", chunk.model_dump())
    yield sse("done", {"download_url": conversion.download_url, "duration": conversion.duration})


async def generate(prepared: Prepared, storage: LocalStorage) -> AsyncIterator[bytes]:
    conversion = prepared.conversion
    total = len(prepared.chunks)
    yield sse("article", article_payload(conversion, total))

    limit = asyncio.Semaphore(get_settings().tts_concurrency)

    async def speak(indices: list[int]) -> tts.SpeechChunk:
        async with limit:
            return await tts.synthesize(
                [conversion.sentences[i] for i in indices], conversion.voice
            )

    tasks = [asyncio.create_task(speak(indices)) for indices in prepared.chunks]
    audio_parts: list[bytes] = []
    elapsed = 0.0
    try:
        for index, (indices, task) in enumerate(zip(prepared.chunks, tasks, strict=True)):
            speech = await task
            await storage.put(cache.chunk_path(conversion.id, index), speech.audio)
            chunk = ChunkInfo(
                index=index,
                total=total,
                audio_url=f"{API_PREFIX}/audio/{conversion.id}/{index}.mp3",
                duration=speech.duration,
                first_sentence=indices[0],
                sentence_starts=[round(elapsed + s, 3) for s in speech.sentence_starts],
            )
            elapsed += speech.duration
            audio_parts.append(speech.audio)
            conversion.chunks.append(chunk)
            yield sse("chunk", chunk.model_dump())
    except AppError as exc:
        yield sse("error", {"code": exc.code, "message": exc.message})
        return
    finally:
        for task in tasks:
            task.cancel()

    conversion.duration = round(elapsed, 3)
    # Constant-bitrate MP3 frames from the same voice concatenate into one valid file.
    await storage.put(cache.full_path(conversion.id), b"".join(audio_parts))
    await cache.save_conversion(storage, conversion, prepared.cache_keys)
    yield sse("done", {"download_url": conversion.download_url, "duration": conversion.duration})


def stream_events(prepared: Prepared, storage: LocalStorage) -> AsyncIterator[bytes]:
    return replay_cached(prepared.conversion) if prepared.cached else generate(prepared, storage)
