"""
WebSocket connection manager.

Maintains a mapping of symbol → set[WebSocket] so that price updates
for a given symbol can be broadcast to all subscribed clients efficiently.
Each symbol has its own subscriber set; connecting/disconnecting is O(1).
"""

import json
import logging
from collections import defaultdict
from typing import Any

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    """
    Thread-safe (asyncio-safe) manager for WebSocket connections grouped
    by symbol.

    Usage:
        manager = ConnectionManager()
        await manager.connect(websocket, "AAPL")
        await manager.broadcast("AAPL", {"price": 182.5})
        manager.disconnect(websocket, "AAPL")
    """

    def __init__(self) -> None:
        # symbol → set of active WebSocket connections
        self._subscribers: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, websocket: WebSocket, symbol: str) -> None:
        """Accept and register the WebSocket for *symbol*."""
        await websocket.accept()
        self._subscribers[symbol.upper()].add(websocket)
        logger.info(
            "WS connected: symbol=%s total=%d",
            symbol,
            len(self._subscribers[symbol.upper()]),
        )

    def disconnect(self, websocket: WebSocket, symbol: str) -> None:
        """Remove the WebSocket from *symbol* subscribers."""
        sym = symbol.upper()
        self._subscribers[sym].discard(websocket)
        # Clean up empty sets to avoid unbounded memory growth
        if not self._subscribers[sym]:
            del self._subscribers[sym]
        logger.info("WS disconnected: symbol=%s", symbol)

    async def broadcast(self, symbol: str, data: dict[str, Any]) -> None:
        """
        Send *data* (as JSON) to all clients subscribed to *symbol*.
        Dead connections are silently removed.
        """
        sym = symbol.upper()
        subscribers = list(self._subscribers.get(sym, []))
        if not subscribers:
            return

        message = json.dumps(data)
        dead: list[WebSocket] = []

        for ws in subscribers:
            try:
                await ws.send_text(message)
            except Exception:
                # Connection is broken — mark for removal
                dead.append(ws)

        for ws in dead:
            self.disconnect(ws, sym)

    def active_symbols(self) -> set[str]:
        """Return the set of symbols with at least one active subscriber."""
        return set(self._subscribers.keys())

    def subscriber_count(self, symbol: str) -> int:
        return len(self._subscribers.get(symbol.upper(), []))


# Singleton instance shared across the application
connection_manager = ConnectionManager()
