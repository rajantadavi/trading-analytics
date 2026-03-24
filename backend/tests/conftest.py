"""
Pytest configuration and shared fixtures.

Settings have defaults for every field, so no .env file is needed in tests.
The DATABASE_URL and REDIS_URL env vars are overridden to clearly communicate
they must never point at real infrastructure during unit tests.
"""
import os

# Override connection settings before any app module is imported.
# The unit tests in this suite do NOT start a live server, connect to Postgres,
# or connect to Redis — these values are intentionally unreachable.
os.environ.setdefault(
    "DATABASE_URL", "postgresql+asyncpg://test:test@localhost/test_db"
)
os.environ.setdefault("REDIS_URL", "redis://localhost:6379/15")
os.environ.setdefault("JWT_SECRET", "ci-test-secret-key-not-used-in-production")
