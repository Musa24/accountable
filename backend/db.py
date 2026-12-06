"""The database engine and the per-request transaction."""

from collections.abc import Iterator
from pathlib import Path

from fastapi import Request
from sqlalchemy import Connection, Engine, create_engine, event

from backend import config

# Requests that only read. Their transactions don't take the write lock, so they never wait for each other.
READ_METHODS = {"GET", "HEAD", "OPTIONS"}


def _casefold(value: str | None) -> str | None:
    return value.casefold() if isinstance(value, str) else value


def make_engine(path: Path | None = None) -> Engine:
    path = path or config.db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        f"sqlite:///{path}",
        # Wait up to 15 seconds for a lock (for example a seed while `npm run dev` runs) instead of failing.
        connect_args={"timeout": 15},
    )

    @event.listens_for(engine, "connect")
    def _on_connect(dbapi_connection, _record) -> None:
        # The driver starts no transactions of its own; _begin below starts each one.
        dbapi_connection.isolation_level = None
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()
        # SQLite's lower() only changes A to Z. Search uses this instead (listing.py).
        dbapi_connection.create_function("casefold", 1, _casefold, deterministic=True)

    @event.listens_for(engine, "begin")
    def _begin(conn: Connection) -> None:
        # A transaction that writes takes the write lock at the start (BEGIN IMMEDIATE). If it read
        # first and asked for the lock later, SQLite would refuse at once while another write is under
        # way, without waiting. Every transaction does this unless it says it only reads, so a seed
        # and every save wait their turn, and the tables, indexes and rows of a reset are all or nothing.
        if conn.get_execution_options().get("read_only"):
            conn.exec_driver_sql("BEGIN")
        else:
            conn.exec_driver_sql("BEGIN IMMEDIATE")

    return engine


def get_conn(request: Request) -> Iterator[Connection]:
    """One transaction per request: committed if the route returns, rolled back if it raises."""
    with request.app.state.engine.connect() as conn:
        if request.method in READ_METHODS:
            conn.execution_options(read_only=True)
        with conn.begin():
            yield conn
