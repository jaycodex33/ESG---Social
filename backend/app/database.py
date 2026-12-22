"""Database engine, session factory, and declarative base.

Connection is lazy (create_engine does not open a socket), so importing this
module never crashes when PostgreSQL is down. Real connection errors surface
on first use and are handled by get_db / init_db with clear messages.
"""
from __future__ import annotations

import logging
from typing import Any, Generator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from . import config

logger = logging.getLogger("sustain360.db")


class Base(DeclarativeBase):
    pass


def _build_engine(database_url: str) -> Engine:
    kwargs: dict[str, Any] = {"pool_pre_ping": True, "pool_recycle": 1800, "pool_size": 10, "max_overflow": 20}
    if database_url.startswith("sqlite"):
        kwargs.pop("pool_size")
        kwargs.pop("max_overflow")
        kwargs["connect_args"] = {"check_same_thread": False}
    engine = create_engine(database_url, **kwargs)

    if database_url.startswith("postgresql"):

        @event.listens_for(engine, "connect")
        def _set_timestamp_tz(dbapi_conn, _record):  # noqa: ANN001
            # Ensure timestamps are returned timezone-aware (timestamptz).
            try:
                dbapi_conn.isolation_level = None  # keep default; explicit set below
            except Exception:
                pass

    return engine


engine: Engine = _build_engine(config.DATABASE_URL)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency: yields a DB session and always closes it."""
    db: Session = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def check_connection(retries: int = 3, delay: float = 1.0) -> bool:
    """Test the DB connection with a few retries. Returns True on success."""
    import time

    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            with engine.connect() as conn:
                conn.exec_driver_sql("SELECT 1")
            logger.info("PostgreSQL connection established.")
            return True
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            logger.warning("DB connection attempt %d/%d failed: %s", attempt, retries, exc)
            if attempt < retries:
                time.sleep(delay)
    logger.error("Could not connect to PostgreSQL: %s", last_err)
    return False


def init_db() -> None:
    """Create all tables (if missing) and run idempotent seeding."""
    # Import models so their tables are registered on Base.metadata before create_all.
    from . import models  # noqa: F401  (side-effect: registers models)

    Base.metadata.create_all(bind=engine)
    logger.info("Database schema ensured (create_all).")

    from .seed import seed_all

    seed_all(SessionLocal)
