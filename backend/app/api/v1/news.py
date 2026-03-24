from fastapi import APIRouter, HTTPException, Query, status

from app.core.deps import RedisDep
from app.schemas.news import NewsResponse
from app.services.news import NewsService

router = APIRouter(prefix="/news", tags=["news"])


@router.get("/{symbol}", response_model=NewsResponse)
async def get_news(
    symbol: str,
    redis: RedisDep,
    from_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    to_date: str | None = Query(default=None, description="YYYY-MM-DD"),
) -> NewsResponse:
    """
    Return recent news articles relevant to *symbol*.
    Results are cached for 15 minutes.
    """
    svc = NewsService(redis)
    try:
        articles = await svc.get_articles(symbol.upper(), from_date, to_date)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"News data unavailable: {exc}",
        )
    return NewsResponse(symbol=symbol.upper(), articles=articles)
