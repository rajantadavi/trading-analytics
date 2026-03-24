"""
Indicator computation service.

All indicators are computed server-side using pandas-ta so that the
frontend only receives ready-to-render series data.
NaN values (which appear at series start before enough bars exist) are
dropped before serialisation.
"""

import pandas as pd
import ta as _ta  # noqa: F401 – package import to ensure availability
import ta.momentum as _ta_mom
import ta.trend as _ta_trend

from app.schemas.indicators import IndicatorResponse, MACDPoint, MAPoint, RSIPoint
from app.schemas.market import OHLCVBar


def _to_dataframe(bars: list[OHLCVBar]) -> pd.DataFrame:
    """Convert a list of OHLCVBar into a pandas DataFrame indexed by time."""
    df = pd.DataFrame([b.model_dump() for b in bars])
    df["time"] = pd.to_datetime(df["time"], unit="s", utc=True)
    df = df.sort_values("time").set_index("time")
    df.rename(
        columns={
            "open": "Open",
            "high": "High",
            "low": "Low",
            "close": "Close",
            "volume": "Volume",
        },
        inplace=True,
    )
    return df


def _unix(ts: pd.Timestamp) -> int:
    """Convert a pandas Timestamp to a Unix timestamp (seconds)."""
    return int(ts.timestamp())


class IndicatorService:
    """
    Stateless service that computes technical indicators from OHLCV data.

    Supported indicators:
      - RSI (period=14)
      - SMA (periods=[20, 50, 200])
      - EMA (periods=[12, 26])
      - MACD (fast=12, slow=26, signal=9)
    """

    # ── RSI ───────────────────────────────────────────────────────────────────

    def compute_rsi(self, bars: list[OHLCVBar], period: int = 14) -> list[RSIPoint]:
        df = _to_dataframe(bars)
        rsi = _ta_mom.RSIIndicator(close=df["Close"], window=period).rsi()
        return [
            RSIPoint(time=_unix(ts), value=round(float(v), 4))
            for ts, v in rsi.dropna().items()
        ]

    # ── Moving Averages ───────────────────────────────────────────────────────

    def compute_sma(
        self, bars: list[OHLCVBar], periods: list[int] | None = None
    ) -> dict[str, list[MAPoint]]:
        if periods is None:
            periods = [20, 50, 200]
        df = _to_dataframe(bars)
        result: dict[str, list[MAPoint]] = {}
        for p in periods:
            sma = _ta_trend.SMAIndicator(close=df["Close"], window=p).sma_indicator()
            result[str(p)] = [
                MAPoint(time=_unix(ts), value=round(float(v), 4))
                for ts, v in sma.dropna().items()
            ]
        return result

    def compute_ema(
        self, bars: list[OHLCVBar], periods: list[int] | None = None
    ) -> dict[str, list[MAPoint]]:
        if periods is None:
            periods = [12, 26]
        df = _to_dataframe(bars)
        result: dict[str, list[MAPoint]] = {}
        for p in periods:
            ema = _ta_trend.EMAIndicator(close=df["Close"], window=p).ema_indicator()
            result[str(p)] = [
                MAPoint(time=_unix(ts), value=round(float(v), 4))
                for ts, v in ema.dropna().items()
            ]
        return result

    # ── MACD ──────────────────────────────────────────────────────────────────

    def compute_macd(
        self,
        bars: list[OHLCVBar],
        fast: int = 12,
        slow: int = 26,
        signal: int = 9,
    ) -> list[MACDPoint]:
        df = _to_dataframe(bars)
        macd_ind = _ta_trend.MACD(
            close=df["Close"], window_fast=fast, window_slow=slow, window_sign=signal
        )
        macd_line = macd_ind.macd()
        signal_line = macd_ind.macd_signal()
        hist = macd_ind.macd_diff()

        combined = pd.concat([macd_line, signal_line, hist], axis=1).dropna()
        combined.columns = ["macd", "signal", "histogram"]  # type: ignore[assignment]
        return [
            MACDPoint(
                time=_unix(ts),
                macd=round(float(row["macd"]), 6),
                signal=round(float(row["signal"]), 6),
                histogram=round(float(row["histogram"]), 6),
            )
            for ts, row in combined.iterrows()
        ]

    # ── All-in-one ────────────────────────────────────────────────────────────

    def compute(
        self,
        bars: list[OHLCVBar],
        types: list[str],
        symbol: str,
        interval: str,
    ) -> IndicatorResponse:
        """
        Compute only the requested indicator *types* and return a single
        IndicatorResponse.  This avoids unnecessary computation when the
        caller only needs, e.g., just RSI.
        """
        types_lower = {t.lower() for t in types}
        return IndicatorResponse(
            symbol=symbol,
            interval=interval,
            rsi=self.compute_rsi(bars) if "rsi" in types_lower else None,
            sma=self.compute_sma(bars) if "sma" in types_lower else None,
            ema=self.compute_ema(bars) if "ema" in types_lower else None,
            macd=self.compute_macd(bars) if "macd" in types_lower else None,
        )
