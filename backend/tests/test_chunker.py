from app.services.chunker import (
    CHUNK_CHARS,
    RAMP_UP_CHARS,
    group_into_chunks,
    paragraph_starts,
    split_sentences,
)


def test_splits_on_sentence_endings() -> None:
    assert split_sentences("It rained. Then it stopped! Did it? Yes.") == [
        "It rained.",
        "Then it stopped!",
        "Did it?",
        "Yes.",
    ]


def test_keeps_abbreviations_and_initials_together() -> None:
    text = "Dr. Rao met U.S. officials on Monday. Mr. J. Smith agreed."
    assert split_sentences(text) == [
        "Dr. Rao met U.S. officials on Monday.",
        "Mr. J. Smith agreed.",
    ]


def test_handles_quotes_and_paragraphs() -> None:
    text = 'She said "enough." He left.\nNew paragraph here'
    assert split_sentences(text) == ['She said "enough."', "He left.", "New paragraph here"]


def test_splits_hindi_on_danda() -> None:
    text = "दिल्ली में बारिश हुई। लोग खुश हैं। स्कूल बंद रहे।"
    assert split_sentences(text) == ["दिल्ली में बारिश हुई।", "लोग खुश हैं।", "स्कूल बंद रहे।"]


def test_chunks_ramp_up_and_cover_every_sentence() -> None:
    sentences = [f"Sentence number {i} has a little bit of text in it." for i in range(200)]
    chunks = group_into_chunks(sentences)

    assert [i for chunk in chunks for i in chunk] == list(range(200))
    sizes = [sum(len(sentences[i]) + 1 for i in chunk) for chunk in chunks]
    assert sizes[0] <= RAMP_UP_CHARS[0]
    assert sizes[1] <= RAMP_UP_CHARS[1]
    assert all(size <= CHUNK_CHARS for size in sizes)
    assert sizes[0] < sizes[1] < sizes[2]


def test_oversized_sentence_gets_its_own_chunk() -> None:
    chunks = group_into_chunks(["short.", "x" * 5000, "after."])
    assert chunks == [[0], [1], [2]]


def test_paragraph_starts_match_sentence_numbering() -> None:
    text = "One. Two.\n\nThree.\nFour. Five. Six."
    assert len(split_sentences(text)) == 6
    assert paragraph_starts(text) == [0, 2, 3]
