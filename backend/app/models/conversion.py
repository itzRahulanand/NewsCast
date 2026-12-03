from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.models.article import ArticleMeta
from app.services.voices import DEFAULT_VOICE, VOICE_IDS


class ConversionRequest(BaseModel):
    url: str = Field(min_length=1, max_length=2048)
    voice: str = DEFAULT_VOICE

    @field_validator("voice")
    @classmethod
    def known_voice(cls, voice: str) -> str:
        if voice not in VOICE_IDS:
            raise ValueError("unknown voice")
        return voice


class ChunkInfo(BaseModel):
    index: int
    total: int
    audio_url: str
    duration: float
    first_sentence: int
    sentence_starts: list[float]


class Conversion(BaseModel):
    id: str
    voice: str
    article: ArticleMeta
    sentences: list[str]
    paragraph_starts: list[int] = []
    chunks: list[ChunkInfo] = []
    duration: float = 0
    download_url: str
    created_at: datetime
