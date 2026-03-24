from typing import Optional

from pydantic import BaseModel


class RSIPoint(BaseModel):
    time: int
    value: float


class MAPoint(BaseModel):
    time: int
    value: float


class MACDPoint(BaseModel):
    time: int
    macd: float
    signal: float
    histogram: float


class IndicatorResponse(BaseModel):
    symbol: str
    interval: str
    rsi: Optional[list[RSIPoint]] = None
    sma: Optional[dict[str, list[MAPoint]]] = None  # key: "20", "50", "200"
    ema: Optional[dict[str, list[MAPoint]]] = None  # key: "12", "26"
    macd: Optional[list[MACDPoint]] = None
