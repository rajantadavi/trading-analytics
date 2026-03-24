from typing import Literal

from pydantic import BaseModel


class Insight(BaseModel):
    """
    A single human-readable observation about a symbol.
    Observations are descriptive only — they never constitute trading advice.
    """

    category: str  # e.g. "RSI", "MACD", "Trend"
    observation: str  # human-readable text
    severity: Literal["info", "warning", "highlight"]  # visual prominence hint


class InsightResponse(BaseModel):
    symbol: str
    insights: list[Insight]
