from pydantic import BaseModel


class OHLCVBar(BaseModel):
    """
    A single OHLCV candlestick.
    'time' is a Unix timestamp (seconds) as required by TradingView
    Lightweight Charts for the 'UTCTimestamp' format.
    """

    time: int  # Unix timestamp seconds
    open: float
    high: float
    low: float
    close: float
    volume: int


class OHLCVResponse(BaseModel):
    symbol: str
    interval: str
    bars: list[OHLCVBar]
