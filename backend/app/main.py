"""
FastAPI application factory.

Startup sequence (lifespan):
  1. Connect to Redis and store the shared client in db/session.py
  2. Create all DB tables (dev convenience; production should use Alembic)
  3. Start the price broadcaster background task

Shutdown sequence:
  1. Cancel price broadcaster
  2. Close Redis connection pool
"""

import asyncio
import logging
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import alerts, auth, indicators, insights, market, news, watchlist, ws
from app.db.session import close_redis, engine, init_redis

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Manage application-level resources across startup and shutdown."""

    # ── Startup ───────────────────────────────────────────────────────────────
    logger.info("Starting up...")

    # Connect Redis
    redis = await init_redis()
    logger.info("Redis connected")

    # Create DB tables (use Alembic migrations in production).
    # init_db re-exports the same Base and side-effect-imports all models.
    from app.db.init_db import Base

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables ready")

    # Start price broadcaster background task
    from app.services.market_data import AlphaVantageService
    from app.tasks.price_broadcaster import run_price_broadcaster

    market_svc = AlphaVantageService(redis)
    broadcaster_task = asyncio.create_task(run_price_broadcaster(market_svc))
    logger.info("Price broadcaster task started")

    yield  # ← application runs here

    # ── Shutdown ──────────────────────────────────────────────────────────────
    logger.info("Shutting down...")
    broadcaster_task.cancel()
    try:
        await broadcaster_task
    except asyncio.CancelledError:
        pass

    await close_redis()
    await engine.dispose()
    logger.info("Shutdown complete")


def create_app() -> FastAPI:
    app = FastAPI(
        title="Trading Analytics Platform",
        description=(
            "Market data, technical indicators, and observational insights. "
            "This platform does not provide trading advice."
        ),
        version="1.0.0",
        lifespan=lifespan,
    )

    # ── CORS ──────────────────────────────────────────────────────────────────
    # Allow any localhost port in development so the frontend works regardless
    # of which port Next.js picks (3000, 3001, 3002, …).
    _dev_origins = [
        f"http://localhost:{p}" for p in range(3000, 3010)
    ] + [f"http://127.0.0.1:{p}" for p in range(3000, 3010)]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_dev_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ── Routers ───────────────────────────────────────────────────────────────
    prefix = "/api/v1"
    app.include_router(auth.router, prefix=prefix)
    app.include_router(market.router, prefix=prefix)
    app.include_router(indicators.router, prefix=prefix)
    app.include_router(news.router, prefix=prefix)
    app.include_router(insights.router, prefix=prefix)
    app.include_router(watchlist.router, prefix=prefix)
    app.include_router(alerts.router, prefix=prefix)
    app.include_router(ws.router, prefix=prefix)

    @app.get("/health", tags=["health"])
    async def health_check() -> dict:
        return {"status": "ok"}

    return app


app = create_app()
