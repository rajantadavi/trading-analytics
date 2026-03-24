import hashlib
import json
import random as _random
import time
from datetime import datetime, timezone

import httpx
import redis.asyncio as aioredis

from app.core.config import settings
from app.schemas.market import OHLCVBar

# Alpha Vantage base URL
_AV_BASE = "https://www.alphavantage.co/query"

# Redis TTLs
_TTL_INTRADAY = 60  # 1 minute — intraday prices change frequently
_TTL_DAILY = 3_600  # 1 hour — daily bars are stable


def _cache_key(symbol: str, interval: str) -> str:
    return f"ohlcv:{symbol.upper()}:{interval}"


def _av_interval_to_function(interval: str) -> tuple[str, str]:
    """
    Map a user-facing interval string to the Alpha Vantage function name and
    interval parameter.  Daily bars use a separate endpoint.
    """
    daily_intervals = {"1D", "1W", "1M"}
    if interval.upper() in daily_intervals:
        return "TIME_SERIES_DAILY", ""
    # Intraday: '1min', '5min', '15min', '30min', '60min'
    av_interval = interval if interval.endswith("min") else f"{interval}min"
    return "TIME_SERIES_INTRADAY", av_interval


def _parse_intraday(raw: dict, symbol: str, interval: str) -> list[OHLCVBar]:
    """Parse Alpha Vantage TIME_SERIES_INTRADAY JSON into OHLCVBar list."""
    key = f"Time Series ({interval})"
    series = raw.get(key, {})
    bars: list[OHLCVBar] = []
    for ts_str, values in sorted(series.items()):
        dt = datetime.strptime(ts_str, "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
        bars.append(
            OHLCVBar(
                time=int(dt.timestamp()),
                open=float(values["1. open"]),
                high=float(values["2. high"]),
                low=float(values["3. low"]),
                close=float(values["4. close"]),
                volume=int(values["5. volume"]),
            )
        )
    return bars


def _parse_daily(raw: dict, symbol: str) -> list[OHLCVBar]:
    """Parse Alpha Vantage TIME_SERIES_DAILY JSON into OHLCVBar list."""
    series = raw.get("Time Series (Daily)", {})
    bars: list[OHLCVBar] = []
    for date_str, values in sorted(series.items()):
        dt = datetime.strptime(date_str, "%Y-%m-%d").replace(tzinfo=timezone.utc)
        bars.append(
            OHLCVBar(
                time=int(dt.timestamp()),
                open=float(values["1. open"]),
                high=float(values["2. high"]),
                low=float(values["3. low"]),
                close=float(values["4. close"]),
                volume=int(values["5. volume"]),
            )
        )
    return bars


def _generate_demo_bars(symbol: str, interval: str, count: int = 100) -> list[OHLCVBar]:
    """
    Return deterministic synthetic OHLCV bars for local dev when no API key is set.
    The same symbol always produces the same sequence so charts look consistent.
    """
    seed = int(hashlib.md5(symbol.upper().encode(), usedforsecurity=False).hexdigest()[:8], 16)
    rng = _random.Random(seed)
    interval_seconds: dict[str, int] = {
        "1min": 60, "5min": 300, "15min": 900,
        "30min": 1800, "60min": 3600, "1D": 86400,
    }
    step = interval_seconds.get(interval, 300)
    now = int(time.time())
    price = 50.0 + (seed % 450)
    bars: list[OHLCVBar] = []
    for i in range(count):
        open_ = round(price, 4)
        change = (rng.random() - 0.498) * price * 0.015
        close_ = round(max(0.01, price + change), 4)
        high = round(max(open_, close_) * (1 + rng.random() * 0.004), 4)
        low = round(min(open_, close_) * (1 - rng.random() * 0.004), 4)
        volume = int(50_000 + rng.random() * 200_000)
        bars.append(OHLCVBar(
            time=now - (count - i) * step,
            open=open_, high=high, low=low, close=close_, volume=volume,
        ))
        price = close_
    return bars


class AlphaVantageService:
    """
    Fetches OHLCV data from Alpha Vantage with Redis caching.

    All network calls are async (httpx); cache reads/writes are async (aioredis).
    Rate limits are handled by the cache TTL — callers within the TTL window
    receive cached data without consuming an API quota slot.
    """

    def __init__(self, redis: aioredis.Redis) -> None:
        self._redis = redis

    async def get_ohlcv(
        self, symbol: str, interval: str = "5min", outputsize: str = "compact"
    ) -> list[OHLCVBar]:
        """
        Return OHLCV bars for *symbol* at *interval*.
        Serves from Redis cache when available; otherwise fetches from Alpha Vantage.
        """
        cache_key = _cache_key(symbol, interval)

        # ── Demo mode (no API key configured) ────────────────────────────────
        if not settings.ALPHA_VANTAGE_API_KEY:
            return _generate_demo_bars(symbol, interval)

        # ── Cache hit ─────────────────────────────────────────────────────────
        cached = await self._redis.get(cache_key)
        if cached:
            return [OHLCVBar(**b) for b in json.loads(cached)]

        # ── Fetch from API ────────────────────────────────────────────────────
        function, av_interval = _av_interval_to_function(interval)
        params: dict = {
            "function": function,
            "symbol": symbol.upper(),
            "outputsize": outputsize,
            "apikey": settings.ALPHA_VANTAGE_API_KEY,
        }
        if av_interval:
            params["interval"] = av_interval

        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = client.get(_AV_BASE, params=params)
            resp = await resp
            resp.raise_for_status()
            raw = resp.json()

        # Alpha Vantage returns a JSON object with an 'Information' key when
        # the rate limit is hit instead of raising an HTTP error code.
        if "Information" in raw or "Note" in raw:
            msg = raw.get("Information") or raw.get("Note", "API limit reached")
            raise RuntimeError(f"Alpha Vantage: {msg}")

        bars = (
            _parse_intraday(raw, symbol, av_interval)
            if av_interval
            else _parse_daily(raw, symbol)
        )

        # ── Write to cache ────────────────────────────────────────────────────
        is_daily = not av_interval
        ttl = _TTL_DAILY if is_daily else _TTL_INTRADAY
        await self._redis.setex(
            cache_key, ttl, json.dumps([b.model_dump() for b in bars])
        )

        return bars

    async def get_latest_quote(self, symbol: str) -> dict:
        """
        Return the latest price quote for *symbol* using the GLOBAL_QUOTE endpoint.
        Used by the WebSocket broadcaster; not cached (always fresh).
        """
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                _AV_BASE,
                params={
                    "function": "GLOBAL_QUOTE",
                    "symbol": symbol.upper(),
                    "apikey": settings.ALPHA_VANTAGE_API_KEY,
                },
            )
            resp.raise_for_status()
            raw = resp.json()

        quote = raw.get("Global Quote", {})
        return {
            "symbol": symbol.upper(),
            "price": float(quote.get("05. price", 0)),
            "change": float(quote.get("09. change", 0)),
            "change_pct": quote.get("10. change percent", "0%").replace("%", ""),
            "time": int(time.time()),
        }
