from typing import Annotated, AsyncGenerator

import redis.asyncio as aioredis
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import decode_token
from app.db.session import AsyncSessionFactory, redis_client

# HTTPBearer extracts "Authorization: Bearer <token>" automatically
_bearer = HTTPBearer()


# ─── Database dependency ──────────────────────────────────────────────────────


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Yield a per-request async database session; always closes on exit."""
    async with AsyncSessionFactory() as session:
        yield session


# ─── Redis dependency ─────────────────────────────────────────────────────────


async def get_redis() -> aioredis.Redis:
    """Return the shared Redis client (connection pool managed at startup)."""
    return redis_client


# ─── Auth dependency ──────────────────────────────────────────────────────────


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(_bearer)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> "User":  # noqa: F821 – forward ref resolved at import time by FastAPI
    """
    Validate the Bearer token and return the authenticated User row.

    Raises HTTP 401 on any validation failure so that no sensitive detail
    is leaked to the caller.
    """
    from sqlalchemy import select

    from app.models.user import User  # local import avoids circular dependency

    invalid_creds = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = decode_token(credentials.credentials)
    except JWTError:
        raise invalid_creds

    # Validate token type — refresh tokens must NOT be used as access tokens
    if payload.get("type") != "access":
        raise invalid_creds

    user_id: str | None = payload.get("sub")
    if not user_id:
        raise invalid_creds

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise invalid_creds

    return user


# ─── Type aliases for FastAPI injection ───────────────────────────────────────

DBDep = Annotated[AsyncSession, Depends(get_db)]
RedisDep = Annotated[aioredis.Redis, Depends(get_redis)]
CurrentUser = Annotated["User", Depends(get_current_user)]  # noqa: F821
