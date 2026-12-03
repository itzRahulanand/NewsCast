from types import SimpleNamespace

import anthropic
import httpx
import pytest

from app.errors import AppError
from app.models.article import Article
from app.services import summarizer
from app.services.voices import VOICES

ARTICLE = Article(
    url="https://news.example/a", source="Example", title="Harbour gets tidal power", text="Body."
)
HINDI = next(v for v in VOICES if v.locale == "hi-IN")


class FakeMessages:
    def __init__(self, result: object) -> None:
        self.result = result
        self.calls: list[dict] = []

    async def create(self, **kwargs: object) -> object:
        self.calls.append(kwargs)
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


def use_client(monkeypatch: pytest.MonkeyPatch, result: object) -> FakeMessages:
    messages = FakeMessages(result)
    monkeypatch.setattr(summarizer, "get_client", lambda: SimpleNamespace(messages=messages))
    return messages


def reply(text: str, stop_reason: str = "end_turn") -> SimpleNamespace:
    return SimpleNamespace(
        stop_reason=stop_reason,
        content=[
            SimpleNamespace(type="thinking", thinking="..."),
            SimpleNamespace(type="text", text=text),
        ],
    )


async def test_returns_text_and_asks_for_the_voice_language(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    messages = use_client(monkeypatch, reply("  Summary text.  "))
    assert await summarizer.summarize(ARTICLE, HINDI) == "Summary text."
    call = messages.calls[0]
    assert "Hindi" in call["system"]
    assert "Harbour gets tidal power" in call["messages"][0]["content"]


@pytest.mark.parametrize("stop_reason", ["refusal", "max_tokens"])
async def test_incomplete_replies_fail_clearly(
    monkeypatch: pytest.MonkeyPatch, stop_reason: str
) -> None:
    use_client(monkeypatch, reply("partial", stop_reason))
    with pytest.raises(AppError) as exc:
        await summarizer.summarize(ARTICLE, HINDI)
    assert exc.value.code == "summary_failed"


def api_error(cls: type[anthropic.APIStatusError], status: int) -> anthropic.APIStatusError:
    request = httpx.Request("POST", "https://api.anthropic.com/v1/messages")
    return cls("error", response=httpx.Response(status, request=request), body=None)


@pytest.mark.parametrize(
    ("error", "code"),
    [
        (api_error(anthropic.RateLimitError, 429), "summary_busy"),
        (api_error(anthropic.AuthenticationError, 401), "summary_failed"),
    ],
)
async def test_api_errors_map_to_app_errors(
    monkeypatch: pytest.MonkeyPatch, error: Exception, code: str
) -> None:
    use_client(monkeypatch, error)
    with pytest.raises(AppError) as exc:
        await summarizer.summarize(ARTICLE, HINDI)
    assert exc.value.code == code
