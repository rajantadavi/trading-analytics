from datetime import datetime

from pydantic import BaseModel


class NewsArticle(BaseModel):
    id: str
    title: str
    description: str
    url: str
    source: str
    published_at: datetime
    symbol: str


class NewsResponse(BaseModel):
    symbol: str
    articles: list[NewsArticle]
