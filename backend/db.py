"""The database engine and the per-request transaction."""

from collections.abc import Iterator
from pathlib import Path

from fastapi import Request
from sqlalchemy import Connection, Engine, create_engine, event

from backend import config


def make_engine(path: Path | None = None) -> Engine:
    path = path or config.db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        f"sqlite:///{path}",
        # Wait for a lock (for example a seed while `npm run dev` runs) instead of failing.
        # autocommit=False gives proper transactions, DDL included, so a reset is all or nothing.
        connect_args={"timeout": 15, "autocommit": False},
    )

    @event.listens_for(engine, "connect")
    def _turn_on_foreign_keys(dbapi_connection, _record) -> None:
        # SQLite ignores this pragma inside a transaction, so step out of the
        # one the driver keeps open, set it, then step back in.
        dbapi_connection.autocommit = True
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()
        dbapi_connection.autocommit = False

    return engine


def get_conn(request: Request) -> Iterator[Connection]:
    """One transaction per request: committed if the route returns, rolled back if it raises."""
    with request.app.state.engine.begin() as conn:
        yield conn
