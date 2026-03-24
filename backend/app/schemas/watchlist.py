from datetime import datetime

from pydantic import BaseModel


class WatchlistItemOut(BaseModel):
    id: str
    symbol: str
    added_at: datetime

    model_config = {"from_attributes": True}


class CreateWatchlistItem(BaseModel):
    symbol: str
