from fastapi import APIRouter, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from app.core.deps import CurrentUser, DBDep
from app.models.watchlist import WatchlistItem
from app.schemas.watchlist import CreateWatchlistItem, WatchlistItemOut

router = APIRouter(prefix="/watchlist", tags=["watchlist"])


@router.get("", response_model=list[WatchlistItemOut])
async def list_watchlist(current_user: CurrentUser, db: DBDep) -> list[WatchlistItem]:
    """Return all symbols in the current user's watchlist, ordered by date added."""
    result = await db.execute(
        select(WatchlistItem)
        .where(WatchlistItem.user_id == current_user.id)
        .order_by(WatchlistItem.added_at.desc())
    )
    return list(result.scalars().all())


@router.post("", response_model=WatchlistItemOut, status_code=status.HTTP_201_CREATED)
async def add_to_watchlist(
    body: CreateWatchlistItem, current_user: CurrentUser, db: DBDep
) -> WatchlistItem:
    """Add a symbol to the current user's watchlist.  Symbols are uppercased."""
    item = WatchlistItem(user_id=current_user.id, symbol=body.symbol.upper())
    db.add(item)
    try:
        await db.commit()
        await db.refresh(item)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"'{body.symbol.upper()}' is already in your watchlist",
        )
    return item


@router.delete("/{symbol}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_from_watchlist(
    symbol: str, current_user: CurrentUser, db: DBDep
) -> None:
    """Remove a symbol from the current user's watchlist."""
    result = await db.execute(
        delete(WatchlistItem).where(
            WatchlistItem.user_id == current_user.id,
            WatchlistItem.symbol == symbol.upper(),
        )
    )
    if result.rowcount == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"'{symbol.upper()}' not found in your watchlist",
        )
    await db.commit()
