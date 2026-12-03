import pytest

from app.api.v1.audio import audio_response

DATA = bytes(range(100))


def test_without_range_returns_whole_file() -> None:
    response = audio_response(DATA, None)
    assert response.status_code == 200
    assert response.body == DATA
    assert response.headers["accept-ranges"] == "bytes"


@pytest.mark.parametrize(
    ("header", "content_range", "body"),
    [
        ("bytes=0-1", "bytes 0-1/100", DATA[0:2]),
        ("bytes=90-", "bytes 90-99/100", DATA[90:]),
        ("bytes=-5", "bytes 95-99/100", DATA[95:]),
        ("bytes=98-500", "bytes 98-99/100", DATA[98:]),
    ],
)
def test_partial_ranges(header: str, content_range: str, body: bytes) -> None:
    response = audio_response(DATA, header)
    assert response.status_code == 206
    assert response.headers["content-range"] == content_range
    assert response.body == body


def test_unsatisfiable_range() -> None:
    response = audio_response(DATA, "bytes=200-300")
    assert response.status_code == 416
    assert response.headers["content-range"] == "bytes */100"
