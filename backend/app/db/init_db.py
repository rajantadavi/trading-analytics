# Import all models here so Alembic's autogenerate sees them via Base.metadata
from app.db.base import Base
from app.models.alert import Alert  # noqa: F401
from app.models.user import User  # noqa: F401
from app.models.watchlist import WatchlistItem  # noqa: F401

__all__ = ["Base"]
