import pytest

from app.errors import AppError
from app.services import tts
from app.services.tts import Boundary, align_sentences


def test_uses_engine_boundaries_when_they_match() -> None:
    sentences = ["First one.", "Second one.", "Third one."]
    boundaries = [
        Boundary(0.1, "First one."),
        Boundary(1.5, "Second one."),
        Boundary(3.2, "Third one."),
    ]
    assert align_sentences(sentences, boundaries, 5.0) == [0.1, 1.5, 3.2]


def test_engine_splitting_one_sentence_in_two_keeps_the_first_start() -> None:
    sentences = ["Dr. Rao spoke.", "Then left."]
    boundaries = [Boundary(0.1, "Dr."), Boundary(0.6, "Rao spoke."), Boundary(2.0, "Then left.")]
    assert align_sentences(sentences, boundaries, 3.0) == [0.1, 2.0]


def test_falls_back_to_proportional_estimates_and_stays_monotonic() -> None:
    sentences = ["aaaa", "bbbb", "cccc", "dddd"]
    starts = align_sentences(sentences, [], 8.0)
    assert starts == [0.0, 2.0, 4.0, 6.0]
    starts = align_sentences(sentences, [Boundary(7.0, "bbbb")], 8.0)
    assert starts == sorted(starts)


class FakeCommunicate:
    def __init__(self, text: str, voice: str, boundary: str) -> None:
        self.text = text

    async def stream(self):
        yield {
            "type": "SentenceBoundary",
            "offset": 1_000_000,
            "duration": 1,
            "text": "Hello there.",
        }
        yield {"type": "audio", "data": b"\x00" * 12_000}
        yield {"type": "SentenceBoundary", "offset": 12_000_000, "duration": 1, "text": "Bye."}
        yield {"type": "audio", "data": b"\x00" * 6_000}


async def test_synthesize_returns_audio_duration_and_starts(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(tts.edge_tts, "Communicate", FakeCommunicate)
    speech = await tts.synthesize(["Hello there.", "Bye."], "en-IN-NeerjaNeural")
    assert len(speech.audio) == 18_000
    assert speech.duration == 3.0
    assert speech.sentence_starts == [0.1, 1.2]


async def test_synthesize_wraps_engine_failures(monkeypatch: pytest.MonkeyPatch) -> None:
    class Broken(FakeCommunicate):
        async def stream(self):
            raise ConnectionError("socket closed")
            yield

    monkeypatch.setattr(tts.edge_tts, "Communicate", Broken)
    with pytest.raises(AppError) as error:
        await tts.synthesize(["Hi."], "en-IN-NeerjaNeural")
    assert error.value.code == "tts_failed"
