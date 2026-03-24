"""
WebSocket endpoint for live price streaming.

Clients connect to: ws://host/api/v1/ws/prices/{symbol}?token=<access_token>

JWT must be passed as a query parameter because browser WebSocket APIs do not
support custom request headers.  The token is validated before the connection
is accepted so that unauthenticated clients are rejected at the handshake.
"""

import logging

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from jose import JWTError
from sqlalchemy import select

from app.core.security import decode_token
from app.db.session import AsyncSessionFactory
from app.models.user import User
from app.services.websocket_manager import connection_manager

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/ws", tags=["websocket"])


async def _authenticate_ws(token: str) -> User | None:
    """
    Validate a JWT access token and return the corresponding User.
    Returns None on any validation failure (caller should close the WS).
    """
    try:
        payload = decode_token(token)
    except JWTError:
        return None

    if payload.get("type") != "access":
        return None

    user_id: str | None = payload.get("sub")
    if not user_id:
        return None

    async with AsyncSessionFactory() as db:
        result = await db.execute(select(User).where(User.id == user_id))
        return result.scalar_one_or_none()


@router.websocket("/prices/{symbol}")
async def ws_prices(
    websocket: WebSocket,
    symbol: str,
    token: str = Query(..., description="JWT access token"),
) -> None:
    """
    Stream live price updates for *symbol* to authenticated clients.

    The client receives JSON objects:
      {"symbol": "AAPL", "price": 182.5, "change": 1.2,
       "change_pct": "0.66", "time": 1711234567}

    Connection is rejected with code 4001 if the token is invalid.
    """
    user = await _authenticate_ws(token)
    if not user:
        # Close before accepting — code 4001 is a custom application-level close
        await websocket.close(code=4001)
        return

    await connection_manager.connect(websocket, symbol)
    logger.info("WS authenticated: user=%s symbol=%s", user.id, symbol)

    try:
        # Keep the connection alive — we only send from the broadcaster task,
        # but we need to receive to detect client disconnection.
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        connection_manager.disconnect(websocket, symbol)
