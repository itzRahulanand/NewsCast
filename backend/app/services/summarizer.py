"""Quick listen: a short spoken-style summary of an article, written by Claude.

Only active when ANTHROPIC_API_KEY is set; without it the rest of the app works unchanged.
"""

from functools import lru_cache

import anthropic

from app.config import get_settings
from app.errors import AppError
from app.models.article import Article
from app.services.voices import Voice

MAX_TOKENS = 8000

SYSTEM = """You turn news articles into short audio summaries that a text-to-speech voice will read aloud.

Write about 300 words in {language}. Open with the single most important development, then give the key facts, who is involved, and why it matters. Use only facts stated in the article; when the article attributes a claim to someone, keep the attribution.

The text is heard, not read, so write plain flowing paragraphs: no headings, lists, markdown, URLs or emoji, and spell out symbols a listener couldn't see. Don't mention that this is a summary or refer to "the article"."""

FAILED = "Quick listen couldn't summarise this article. Listen to the full version instead."


@lru_cache
def get_client() -> anthropic.AsyncAnthropic:
    key = get_settings().anthropic_api_key
    return anthropic.AsyncAnthropic(api_key=key.get_secret_value() if key else None)


async def summarize(article: Article, voice: Voice) -> str:
    try:
        message = await get_client().messages.create(
            model=get_settings().summary_model,
            max_tokens=MAX_TOKENS,
            system=SYSTEM.format(language=voice.language),
            output_config={"effort": "low"},
            messages=[
                {
                    "role": "user",
                    "content": f"<article>\n<title>{article.title}</title>\n"
                    f"{article.text}\n</article>",
                }
            ],
        )
    except anthropic.RateLimitError as exc:
        raise AppError(
            "summary_busy",
            "Quick listen is busy right now. Try again in a minute, or listen to the full article.",
            503,
        ) from exc
    except anthropic.APIError as exc:
        raise AppError("summary_failed", FAILED, 502) from exc

    text = "".join(block.text for block in message.content if block.type == "text").strip()
    if message.stop_reason != "end_turn" or not text:
        raise AppError("summary_failed", FAILED, 502)
    return text
