from pydantic import BaseModel


class ArticleMeta(BaseModel):
    url: str
    title: str
    source: str
    author: str | None = None
    published_at: str | None = None
    image_url: str | None = None
    language: str | None = None


class Article(ArticleMeta):
    text: str
