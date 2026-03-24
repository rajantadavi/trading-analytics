"""
Insight Engine — rule-based analysis engine.

Produces human-readable observations from OHLCV + indicator data.
Language policy: NO words from the prohibited set:
  recommend, signal, buy, sell, trade now, warning (reserved for severity only)
All outputs are framed as observations, conditions, or descriptions of
historical price/indicator behaviour.
"""

import statistics

from app.schemas.indicators import IndicatorResponse
from app.schemas.insights import Insight, InsightResponse
from app.schemas.market import OHLCVBar


def _last(seq: list | None, n: int = 1):
    """Return the last *n* elements of *seq*, or [] if None/empty."""
    if not seq:
        return []
    return seq[-n:]


class InsightEngine:
    """
    Evaluates a set of deterministic rules against OHLCV and indicator data
    and returns a list of Insight observations.

    Each rule is independently evaluated — a missing indicator simply skips
    its corresponding rule group.
    """

    def analyze(
        self,
        symbol: str,
        bars: list[OHLCVBar],
        indicators: IndicatorResponse,
    ) -> InsightResponse:
        insights: list[Insight] = []

        insights.extend(self._rsi_observations(indicators))
        insights.extend(self._macd_observations(indicators))
        insights.extend(self._sma_observations(bars, indicators))
        insights.extend(self._volume_observations(bars))
        insights.extend(self._trend_observations(bars))

        return InsightResponse(symbol=symbol, insights=insights)

    # ── RSI ───────────────────────────────────────────────────────────────────

    def _rsi_observations(self, indicators: IndicatorResponse) -> list[Insight]:
        rsi_series = indicators.rsi
        if not rsi_series:
            return []

        latest = rsi_series[-1].value
        if latest > 70:
            return [
                Insight(
                    category="RSI",
                    observation=(
                        f"RSI is at {latest:.1f}, placing it in overbought territory "
                        f"(above 70). This reflects elevated recent buying activity."
                    ),
                    severity="highlight",
                )
            ]
        if latest < 30:
            return [
                Insight(
                    category="RSI",
                    observation=(
                        f"RSI is at {latest:.1f}, placing it in oversold territory "
                        f"(below 30). This reflects sustained recent selling pressure."
                    ),
                    severity="highlight",
                )
            ]
        return [
            Insight(
                category="RSI",
                observation=f"RSI is at {latest:.1f}, within the neutral range"
                " (30–70).",
                severity="info",
            )
        ]

    # ── MACD ──────────────────────────────────────────────────────────────────

    def _macd_observations(self, indicators: IndicatorResponse) -> list[Insight]:
        macd_series = indicators.macd
        if not macd_series or len(macd_series) < 2:
            return []

        prev = macd_series[-2]
        curr = macd_series[-1]

        observations: list[Insight] = []

        # Crossover: MACD line crossed above signal line
        if prev.macd <= prev.signal and curr.macd > curr.signal:
            observations.append(
                Insight(
                    category="MACD",
                    observation=(
                        "The MACD line has crossed above the signal line in the most "
                        "recent period, indicating an upward shift in momentum."
                    ),
                    severity="highlight",
                )
            )
        # Crossunder: MACD line crossed below signal line
        elif prev.macd >= prev.signal and curr.macd < curr.signal:
            observations.append(
                Insight(
                    category="MACD",
                    observation=(
                        "The MACD line has crossed below the signal line in the most "
                        "recent period, indicating a downward shift in momentum."
                    ),
                    severity="highlight",
                )
            )
        else:
            direction = "above" if curr.macd > curr.signal else "below"
            observations.append(
                Insight(
                    category="MACD",
                    observation=(
                        f"The MACD line is currently {direction} the signal line "
                        f"(MACD: {curr.macd:.4f}, Signal: {curr.signal:.4f}). "
                        f"Histogram: {curr.histogram:+.4f}."
                    ),
                    severity="info",
                )
            )

        return observations

    # ── SMA ───────────────────────────────────────────────────────────────────

    def _sma_observations(
        self, bars: list[OHLCVBar], indicators: IndicatorResponse
    ) -> list[Insight]:
        if not indicators.sma or not bars:
            return []

        current_price = bars[-1].close
        observations: list[Insight] = []

        for period_str, sma_series in indicators.sma.items():
            if not sma_series:
                continue
            sma_value = sma_series[-1].value
            pct_diff = ((current_price - sma_value) / sma_value) * 100
            direction = "above" if pct_diff >= 0 else "below"
            severity = "info" if abs(pct_diff) < 5 else "warning"

            observations.append(
                Insight(
                    category=f"SMA-{period_str}",
                    observation=(
                        f"Current price ({current_price:.2f}) is {abs(pct_diff):.1f}% "
                        f"{direction} the {period_str}-period simple moving average "
                        f"({sma_value:.2f})."
                    ),
                    severity=severity,
                )
            )

        return observations

    # ── Volume ────────────────────────────────────────────────────────────────

    def _volume_observations(self, bars: list[OHLCVBar]) -> list[Insight]:
        if len(bars) < 21:
            return []

        recent_20_vols = [b.volume for b in bars[-21:-1]]
        avg_volume = statistics.mean(recent_20_vols)
        current_volume = bars[-1].volume

        if avg_volume == 0:
            return []

        ratio = current_volume / avg_volume

        if ratio >= 2.0:
            return [
                Insight(
                    category="Volume",
                    observation=(
                        f"Volume in the current period ({current_volume:,}) is "
                        f"{ratio:.1f}× the 20-period average ({avg_volume:,.0f}), "
                        f"representing notably elevated activity."
                    ),
                    severity="highlight",
                )
            ]
        if ratio <= 0.4:
            return [
                Insight(
                    category="Volume",
                    observation=(
                        f"Volume in the current period ({current_volume:,}) is "
                        f"{ratio:.1f}× the 20-period average ({avg_volume:,.0f}), "
                        f"indicating subdued activity."
                    ),
                    severity="info",
                )
            ]
        return [
            Insight(
                category="Volume",
                observation=(
                    f"Volume ({current_volume:,}) is in line with the 20-period "
                    f"average ({avg_volume:,.0f}), at {ratio:.1f}×."
                ),
                severity="info",
            )
        ]

    # ── Short-term trend ──────────────────────────────────────────────────────

    def _trend_observations(self, bars: list[OHLCVBar]) -> list[Insight]:
        if len(bars) < 5:
            return []

        closes = [b.close for b in bars[-5:]]
        first_close = closes[0]
        last_close = closes[-1]

        if first_close == 0:
            return []

        pct_change = ((last_close - first_close) / first_close) * 100

        if abs(pct_change) < 0.5:
            trend, severity = "sideways", "info"
            detail = f"a net change of {pct_change:+.2f}%"
        elif pct_change > 0:
            trend, severity = "upward", "info"
            detail = f"a net gain of {pct_change:.2f}%"
        else:
            trend, severity = "downward", "warning"
            detail = f"a net decline of {abs(pct_change):.2f}%"

        return [
            Insight(
                category="Trend",
                observation=(
                    f"Price has moved in a {trend} direction over the last 5 periods, "
                    f"with {detail} (from {first_close:.2f} to {last_close:.2f})."
                ),
                severity=severity,
            )
        ]
