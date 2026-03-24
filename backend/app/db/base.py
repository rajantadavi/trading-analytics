from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """
    Shared SQLAlchemy declarative base.
    All ORM models inherit from this class so that Alembic's autogenerate
    can discover them from a single metadata object.
    """

    pass
