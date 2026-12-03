from pydantic import BaseModel, Field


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


class PreviewRequest(BaseModel):
    url: str = Field(min_length=1, max_length=2048)


class ArticlePreview(ArticleMeta):
    minutes: int
