import json
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.api import deps
from app.config import get_settings
from app.errors import AppError
from app.main import app
from app.services import summarizer, tts
from app.services.fetcher import FetchedPage
from app.services.storage import LocalStorage

ARTICLE_HTML = (Path(__file__).parent / "fixtures" / "article.html").read_bytes()
ARTICLE_URL = "https://coastal-ledger.example/news/tidal-power"


@pytest.fixture
def client(tmp_path: Path, fake_dns: dict, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    fetches: list[str] = []

    async def fake_fetch(url: str, _client) -> FetchedPage:
        fetches.append(url)
        return FetchedPage(url=ARTICLE_URL, html=ARTICLE_HTML)

    async def fake_synthesize(sentences: list[str], voice: str) -> tts.SpeechChunk:
        return tts.SpeechChunk(
            b"ID3" + b"\x00" * 600, 1.0, [i / len(sentences) for i in range(len(sentences))]
        )

    monkeypatch.setattr("app.services.conversion.fetch_html", fake_fetch)
    monkeypatch.setattr(tts, "synthesize", fake_synthesize)
    app.dependency_overrides[deps.storage] = lambda: LocalStorage(tmp_path)
    deps.convert_rate_limit.hits.clear()
    with TestClient(app) as test_client:
        test_client.fetches = fetches  # type: ignore[attr-defined]
        yield test_client
    app.dependency_overrides.clear()


def events(body: str) -> list[tuple[str, dict]]:
    parsed = []
    for block in body.strip().split("\n\n"):
        fields = dict(line.split(": ", 1) for line in block.splitlines())
        parsed.append((fields["event"], json.loads(fields["data"])))
    return parsed


def convert(client: TestClient, url: str = ARTICLE_URL, **extra) -> list[tuple[str, dict]]:
    response = client.post("/api/v1/conversions", json={"url": url, **extra})
    assert response.status_code == 200, response.text
    assert response.headers["content-type"].startswith("text/event-stream")
    return events(response.text)


def test_streams_article_then_chunks_then_done(client: TestClient) -> None:
    stream = convert(client)
    names = [name for name, _ in stream]
    assert names[0] == "article"
    assert names[-1] == "done"
    assert set(names[1:-1]) == {"chunk"}

    article = stream[0][1]
    assert article["article"]["title"] == "Harbour town opens tidal power plant"
    chunks = [data for name, data in stream if name == "chunk"]
    assert len(chunks) == article["total_chunks"] > 1
    assert [c["index"] for c in chunks] == list(range(len(chunks)))
    assert chunks[1]["sentence_starts"][0] == pytest.approx(1.0)  # offset by chunk 0's duration

    conversion_id = article["id"]
    audio = client.get(chunks[0]["audio_url"])
    assert audio.status_code == 200
    assert audio.headers["content-type"] == "audio/mpeg"
    full = client.get(stream[-1][1]["download_url"])
    assert len(full.content) == sum(603 for _ in chunks)

    saved = client.get(f"/api/v1/conversions/{conversion_id}").json()
    assert saved["duration"] == pytest.approx(len(chunks))


def test_second_request_is_served_from_cache(client: TestClient) -> None:
    first = convert(client)
    second = convert(client, url=ARTICLE_URL + "?utm_source=newsletter")
    assert second[0][1]["id"] == first[0][1]["id"]
    assert len(client.fetches) == 1  # type: ignore[attr-defined]


def test_different_voice_is_a_separate_conversion(client: TestClient) -> None:
    first = convert(client)
    second = convert(client, voice="en-GB-RyanNeural")
    assert second[0][1]["id"] != first[0][1]["id"]


def test_tts_failure_arrives_as_error_event(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def broken(sentences: list[str], voice: str) -> tts.SpeechChunk:
        raise AppError("tts_failed", "The voice service didn't respond. Try again.", 502)

    monkeypatch.setattr(tts, "synthesize", broken)
    stream = convert(client)
    assert stream[-1] == (
        "error",
        {"code": "tts_failed", "message": "The voice service didn't respond. Try again."},
    )


def test_blocked_url_gets_status_and_error_body(client: TestClient) -> None:
    response = client.post("/api/v1/conversions", json={"url": "http://127.0.0.1:8000/"})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "blocked_host"


def test_unknown_voice_is_rejected(client: TestClient) -> None:
    response = client.post("/api/v1/conversions", json={"url": ARTICLE_URL, "voice": "robot"})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"


def test_rate_limit(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(deps.convert_rate_limit, "limit", 2)
    for _ in range(2):
        convert(client)
    response = client.post("/api/v1/conversions", json={"url": ARTICLE_URL})
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "rate_limited"


def test_unknown_conversion_and_audio_are_404(client: TestClient) -> None:
    missing = "0" * 32
    assert client.get(f"/api/v1/conversions/{missing}").status_code == 404
    assert client.get(f"/api/v1/audio/{missing}.mp3").json()["error"]["code"] == "not_found"
    assert client.get("/api/v1/audio/../../etc/passwd.mp3").status_code == 404


def test_voices_and_features(client: TestClient) -> None:
    voices = client.get("/api/v1/voices").json()
    assert voices["default"] in {v["id"] for v in voices["voices"]}
    assert {v["locale"] for v in voices["voices"]} == {
        "en-IN",
        "en-US",
        "en-GB",
        "hi-IN",
        "ta-IN",
        "ml-IN",
    }


def test_quick_listen_is_off_without_a_key(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "anthropic_api_key", None)
    assert client.get("/api/v1/features").json() == {"quick_listen": False, "accounts": False}
    response = client.post("/api/v1/conversions", json={"url": ARTICLE_URL, "mode": "summary"})
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "quick_listen_off"


def test_summary_mode_reads_the_summary_and_caches_separately(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "anthropic_api_key", SecretStr("test"))
    languages: list[str] = []

    async def fake_summarize(article, voice) -> str:
        languages.append(voice.language)
        return "Tidal turbines are coming to the harbour. Work starts in May."

    monkeypatch.setattr(summarizer, "summarize", fake_summarize)
    assert client.get("/api/v1/features").json()["quick_listen"] is True

    summary = convert(client, mode="summary", voice="ta-IN-PallaviNeural")
    _, article = summary[0]
    assert article["mode"] == "summary"
    assert article["sentences"] == [
        "Tidal turbines are coming to the harbour.",
        "Work starts in May.",
    ]
    assert languages == ["Tamil"]

    full = convert(client, voice="ta-IN-PallaviNeural")
    assert full[0][1]["mode"] == "full"
    assert full[0][1]["id"] != article["id"]


def test_preview_returns_metadata_without_audio(client: TestClient) -> None:
    response = client.post("/api/v1/previews", json={"url": ARTICLE_URL})
    assert response.status_code == 200, response.text
    preview = response.json()
    assert preview["url"] == ARTICLE_URL
    assert preview["title"]
    assert preview["minutes"] >= 1
    assert "text" not in preview


def test_preview_rejects_private_hosts(client: TestClient, fake_dns: dict) -> None:
    fake_dns["intranet.example"] = ["10.0.0.5"]
    response = client.post("/api/v1/previews", json={"url": "http://intranet.example/admin"})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "blocked_host"
