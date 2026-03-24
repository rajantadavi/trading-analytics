"""
Alert evaluation service.

Checks a stored Alert against the current market/indicator data to determine
whether the user-defined threshold condition has been met.
"""

from app.models.alert import Alert
from app.schemas.indicators import IndicatorResponse
from app.schemas.market import OHLCVBar


class AlertEvaluator:
    """
    Stateless evaluator.  Given an Alert and freshly computed data, returns
    True if the alert condition is currently satisfied.

    Supported metrics:
      'price'          — last close price
      'rsi'            — last RSI value (requires indicators.rsi)
      'macd_histogram' — last MACD histogram value (requires indicators.macd)
    """

    def evaluate(
        self,
        alert: Alert,
        bars: list[OHLCVBar],
        indicators: IndicatorResponse,
    ) -> bool:
        value = self._resolve_metric(alert.metric, bars, indicators)
        if value is None:
            return False
        return self._compare(value, alert.operator, alert.threshold)

    # ── Metric resolution ─────────────────────────────────────────────────────

    def _resolve_metric(
        self,
        metric: str,
        bars: list[OHLCVBar],
        indicators: IndicatorResponse,
    ) -> float | None:
        if metric == "price":
            return bars[-1].close if bars else None

        if metric == "rsi":
            return indicators.rsi[-1].value if indicators.rsi else None

        if metric == "macd_histogram":
            return indicators.macd[-1].histogram if indicators.macd else None

        return None

    # ── Comparison ────────────────────────────────────────────────────────────

    @staticmethod
    def _compare(value: float, operator: str, threshold: float) -> bool:
        if operator == "gt":
            return value > threshold
        if operator == "lt":
            return value < threshold
        return False
