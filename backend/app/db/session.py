import redis.asyncio as aioredis
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings

# ─── SQLAlchemy async engine ──────────────────────────────────────────────────

# pool_pre_ping ensures stale connections are recycled rather than causing
# cryptic errors on first use after a database restart.
engine = create_async_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
    echo=settings.APP_ENV == "development",
)

AsyncSessionFactory: async_sessionmaker[AsyncSession] = async_sessionmaker(
    bind=engine,
    expire_on_commit=False,  # avoids lazy-load errors after commit
    autoflush=False,
    class_=AsyncSession,
)


# ─── Redis client (shared connection pool) ────────────────────────────────────

# Initialised as None; replaced in main.py lifespan before first request.
redis_client: aioredis.Redis | None = None


async def init_redis() -> aioredis.Redis:
    """Create and store the global Redis connection pool."""
    global redis_client
    redis_client = await aioredis.from_url(
        settings.REDIS_URL,
        encoding="utf-8",
        decode_responses=True,
    )
    await redis_client.ping()
    return redis_client


async def close_redis() -> None:
    """Gracefully close the Redis connection pool on shutdown."""
    if redis_client:
        await redis_client.aclose()
