import hashlib
import json
from datetime import datetime

import httpx
import redis.asyncio as aioredis

from app.core.config import settings
from app.schemas.news import NewsArticle

_NEWS_BASE = "https://newsapi.org/v2/everything"
_TTL_NEWS = 900  # 15 minutes


def _cache_key(symbol: str, from_date: str, to_date: str) -> str:
    key_raw = f"news:{symbol.upper()}:{from_date}:{to_date}"
    return hashlib.md5(key_raw.encode(), usedforsecurity=False).hexdigest()


class NewsService:
    """
    Fetches news articles relevant to a ticker symbol from the NewsAPI.org
    'everything' endpoint, with Redis caching to stay within API quotas.
    """

    def __init__(self, redis: aioredis.Redis) -> None:
        self._redis = redis

    async def get_articles(
        self,
        symbol: str,
        from_date: str | None = None,
        to_date: str | None = None,
    ) -> list[NewsArticle]:
        """
        Return news articles for *symbol* within the optional date range.
        Dates should be in 'YYYY-MM-DD' format.
        """
        from_date = from_date or datetime.utcnow().strftime("%Y-%m-%d")
        to_date = to_date or datetime.utcnow().strftime("%Y-%m-%d")

        cache_key = _cache_key(symbol, from_date, to_date)

        # ── Cache hit ─────────────────────────────────────────────────────────
        cached = await self._redis.get(cache_key)
        if cached:
            return [NewsArticle(**a) for a in json.loads(cached)]

        # ── Fetch from NewsAPI ────────────────────────────────────────────────
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                _NEWS_BASE,
                params={
                    "q": symbol,
                    "from": from_date,
                    "to": to_date,
                    "sortBy": "publishedAt",
                    "language": "en",
                    "pageSize": 50,
                    "apiKey": settings.NEWS_API_KEY,
                },
            )
            resp.raise_for_status()
            raw = resp.json()

        articles: list[NewsArticle] = []
        for i, item in enumerate(raw.get("articles", [])):
            published = item.get("publishedAt")
            if not published:
                continue
            articles.append(
                NewsArticle(
                    id=hashlib.md5(
                        f"{symbol}{published}{i}".encode(), usedforsecurity=False
                    ).hexdigest(),
                    title=item.get("title") or "",
                    description=item.get("description") or "",
                    url=item.get("url") or "",
                    source=item.get("source", {}).get("name") or "Unknown",
                    published_at=datetime.fromisoformat(
                        published.replace("Z", "+00:00")
                    ),
                    symbol=symbol.upper(),
                )
            )

        # ── Write to cache ────────────────────────────────────────────────────
        await self._redis.setex(
            cache_key,
            _TTL_NEWS,
            json.dumps([a.model_dump(mode="json") for a in articles]),
        )

        return articles
