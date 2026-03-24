from fastapi import APIRouter, HTTPException, Query, status

from app.core.deps import RedisDep
from app.schemas.insights import InsightResponse
from app.services.indicators import IndicatorService
from app.services.insights import InsightEngine
from app.services.market_data import AlphaVantageService

router = APIRouter(prefix="/insights", tags=["insights"])

_indicator_svc = IndicatorService()
_insight_engine = InsightEngine()


@router.get("/{symbol}", response_model=InsightResponse)
async def get_insights(
    symbol: str,
    redis: RedisDep,
    interval: str = Query(default="5min"),
) -> InsightResponse:
    """
    Return a set of human-readable observations about *symbol*.

    Internally fetches OHLCV data and computes all four indicator groups
    before passing them through the rule-based InsightEngine.

    All observations are descriptive — they do not constitute advice.
    """
    market_svc = AlphaVantageService(redis)
    try:
        bars = await market_svc.get_ohlcv(symbol.upper(), interval)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc)
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Market data unavailable: {exc}",
        )

    if not bars:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No data found for symbol '{symbol}'",
        )

    # Compute all indicators for the insight engine
    indicators = _indicator_svc.compute(
        bars, ["rsi", "macd", "sma"], symbol.upper(), interval
    )

    return _insight_engine.analyze(symbol.upper(), bars, indicators)
