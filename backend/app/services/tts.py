"""Text-to-speech via edge-tts, returning MP3 bytes plus per-sentence start times."""

from dataclasses import dataclass

import edge_tts

from app.errors import AppError

# edge-tts streams constant-bitrate MP3 (audio-24khz-48kbitrate-mono-mp3), so byte length
# gives an exact duration without decoding.
BYTES_PER_SECOND = 48_000 / 8
TICKS_PER_SECOND = 10_000_000


@dataclass(frozen=True)
class Boundary:
    start: float
    text: str


@dataclass(frozen=True)
class SpeechChunk:
    audio: bytes
    duration: float
    sentence_starts: list[float]


def align_sentences(
    sentences: list[str], boundaries: list[Boundary], duration: float
) -> list[float]:
    """Map the TTS engine's sentence boundaries onto our own sentences.

    The engine may split text differently from us, so each boundary is located in our
    joined text and assigned to the sentence it starts in. Sentences with no boundary get a
    start time proportional to their position in the text.
    """
    offsets: list[int] = []
    position = 0
    for sentence in sentences:
        offsets.append(position)
        position += len(sentence) + 1
    joined = " ".join(sentences)
    starts = [duration * offset / max(position, 1) for offset in offsets]
    matched = [False] * len(sentences)

    cursor = 0
    for boundary in boundaries:
        found = joined.find(boundary.text.strip()[:40], cursor)
        if found < 0:
            continue
        cursor = found + 1
        index = max(i for i, offset in enumerate(offsets) if offset <= found)
        if not matched[index]:
            starts[index], matched[index] = boundary.start, True

    for i in range(1, len(starts)):
        starts[i] = max(starts[i], starts[i - 1])
    return [round(s, 3) for s in starts]


async def synthesize(sentences: list[str], voice: str) -> SpeechChunk:
    communicate = edge_tts.Communicate(" ".join(sentences), voice, boundary="SentenceBoundary")
    audio = bytearray()
    boundaries: list[Boundary] = []
    try:
        async for event in communicate.stream():
            if event["type"] == "audio":
                audio.extend(event["data"])
            elif event["type"] == "SentenceBoundary":
                boundaries.append(Boundary(event["offset"] / TICKS_PER_SECOND, event["text"]))
    except Exception as exc:  # edge-tts raises several unrelated network/protocol errors
        raise AppError("tts_failed", "The voice service didn't respond. Try again.", 502) from exc
    if not audio:
        raise AppError("tts_failed", "The voice service returned no audio. Try again.", 502)
    duration = round(len(audio) / BYTES_PER_SECOND, 3)
    return SpeechChunk(bytes(audio), duration, align_sentences(sentences, boundaries, duration))
