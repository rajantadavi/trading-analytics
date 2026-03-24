from fastapi import APIRouter, HTTPException, Query, status

from app.core.deps import RedisDep
from app.schemas.indicators import IndicatorResponse
from app.services.indicators import IndicatorService
from app.services.market_data import AlphaVantageService

router = APIRouter(prefix="/market", tags=["indicators"])
_indicator_svc = IndicatorService()


@router.get("/{symbol}/indicators", response_model=IndicatorResponse)
async def get_indicators(
    symbol: str,
    redis: RedisDep,
    types: str = Query(
        default="rsi,macd,sma",
        description="Comma-separated list: rsi, macd, sma, ema",
    ),
    interval: str = Query(default="5min"),
) -> IndicatorResponse:
    """
    Compute technical indicators for *symbol*.

    Only indicators listed in *types* are computed, saving CPU for callers
    that only need a subset.
    """
    # Fetch OHLCV (cached)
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

    requested_types = [t.strip().lower() for t in types.split(",") if t.strip()]
    return _indicator_svc.compute(bars, requested_types, symbol.upper(), interval)
