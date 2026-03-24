from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel


class CreateAlert(BaseModel):
    symbol: str
    metric: Literal["price", "rsi", "macd_histogram"]
    operator: Literal["gt", "lt"]
    threshold: float


class AlertOut(BaseModel):
    id: str
    symbol: str
    metric: str
    operator: str
    threshold: float
    active: bool
    triggered_at: Optional[datetime]
    created_at: datetime

    model_config = {"from_attributes": True}
