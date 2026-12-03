"""Sentence splitting and grouping into TTS-sized chunks."""

import re

# A sentence ends at . ! ? or the Devanagari danda, optionally followed by one closing quote
# or bracket, then whitespace, unless the next word starts lowercase (e.g. "U.S. officials").
SENTENCE_END = re.compile(r"(?:(?<=[.!?।॥])|(?<=[.!?।॥][\"'”’)\]]))\s+(?=[^a-z\s])")
ABBREVIATIONS = {
    "mr.", "mrs.", "ms.", "dr.", "prof.", "st.", "jr.", "sr.", "vs.", "no.", "inc.", "ltd.",
    "co.", "gov.", "sen.", "rep.", "gen.", "col.", "lt.", "sgt.", "capt.", "rev.", "fig.",
    "jan.", "feb.", "mar.", "apr.", "aug.", "sept.", "oct.", "nov.", "dec.",
}  # fmt: skip

# Small leading chunks start playback quickly; later ones are larger to cut request overhead.
RAMP_UP_CHARS = (250, 900)
CHUNK_CHARS = 1800


def split_sentences(text: str) -> list[str]:
    sentences: list[str] = []
    for paragraph in text.splitlines():
        pending = ""
        for piece in SENTENCE_END.split(paragraph.strip()):
            pending = f"{pending} {piece}".strip() if pending else piece.strip()
            last_word = pending.rsplit(" ", 1)[-1].lower()
            if last_word in ABBREVIATIONS or re.fullmatch(r"[a-z]\.", last_word):
                continue
            if pending:
                sentences.append(pending)
            pending = ""
        if pending:
            sentences.append(pending)
    return sentences


def paragraph_starts(text: str) -> list[int]:
    """Index of the first sentence of each paragraph, matching split_sentences' numbering."""
    starts: list[int] = []
    count = 0
    for paragraph in text.splitlines():
        sentences = split_sentences(paragraph)
        if sentences:
            starts.append(count)
            count += len(sentences)
    return starts


def group_into_chunks(sentences: list[str]) -> list[list[int]]:
    """Group sentence indices into chunks, ramping up in size."""
    chunks: list[list[int]] = []
    current: list[int] = []
    size = 0
    for index, sentence in enumerate(sentences):
        limit = RAMP_UP_CHARS[len(chunks)] if len(chunks) < len(RAMP_UP_CHARS) else CHUNK_CHARS
        if current and size + len(sentence) > limit:
            chunks.append(current)
            current, size = [], 0
        current.append(index)
        size += len(sentence) + 1
    if current:
        chunks.append(current)
    return chunks
