from fastapi import APIRouter, HTTPException, Query, status

from app.core.deps import RedisDep
from app.schemas.market import OHLCVResponse
from app.services.market_data import AlphaVantageService

router = APIRouter(prefix="/market", tags=["market"])


@router.get("/{symbol}/ohlcv", response_model=OHLCVResponse)
async def get_ohlcv(
    symbol: str,
    redis: RedisDep,
    interval: str = Query(default="5min", description="1min|5min|15min|30min|60min|1D"),
    outputsize: str = Query(default="compact", description="compact (100 bars) | full"),
) -> OHLCVResponse:
    """
    Return OHLCV candlestick data for *symbol*.

    Results are cached in Redis (60 s intraday, 1 h daily) to limit Alpha
    Vantage API consumption.
    """
    svc = AlphaVantageService(redis)
    try:
        bars = await svc.get_ohlcv(symbol.upper(), interval, outputsize)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc)
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Market data unavailable: {exc}",
        )

    return OHLCVResponse(symbol=symbol.upper(), interval=interval, bars=bars)
