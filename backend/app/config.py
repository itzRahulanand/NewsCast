from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    cors_origins: list[str] = ["http://localhost:5173"]

    local_storage_dir: Path = Path(".data")
    fetch_timeout_s: float = 10.0
    fetch_max_bytes: int = 5_000_000
    min_article_words: int = 150
    max_article_chars: int = 60_000
    tts_concurrency: int = 3
    convert_rate_limit: int = 10
    convert_rate_window_s: int = 60

    # Quick listen summaries are off unless a key is set.
    anthropic_api_key: SecretStr | None = None
    summary_model: str = "claude-haiku-5-5"


@lru_cache
def get_settings() -> Settings:
    return Settings()
