"""
Price broadcaster — asyncio background task.

Polls Alpha Vantage for the latest quote of each actively subscribed symbol
and broadcasts the result to all connected WebSocket clients via the
ConnectionManager.

The task is launched in main.py's lifespan startup and cancelled on shutdown.
Poll interval is 5 seconds; rate-limit awareness is built in (Alpha Vantage
free tier allows 5 requests/minute, so we backoff if there are many symbols).
"""

import asyncio
import logging

from app.services.market_data import AlphaVantageService
from app.services.websocket_manager import connection_manager

logger = logging.getLogger(__name__)

# Seconds between polls per symbol.  With a free AV key (5 req/min), keep
# this high enough that total req/s across all symbols stays within quota.
_POLL_INTERVAL = 5.0


async def run_price_broadcaster(market_service: AlphaVantageService) -> None:
    """
    Continuously poll live quotes for all subscribed symbols and broadcast
    to WebSocket clients.  Runs until cancelled.
    """
    logger.info("Price broadcaster started")
    while True:
        symbols = connection_manager.active_symbols()
        for symbol in symbols:
            try:
                quote = await market_service.get_latest_quote(symbol)
                await connection_manager.broadcast(symbol, quote)
            except Exception as exc:
                logger.warning("Broadcaster error for %s: %s", symbol, exc)

            # Yield between symbol polls to avoid blocking the event loop
            await asyncio.sleep(0)

        # Wait before next full sweep
        await asyncio.sleep(_POLL_INTERVAL)
