"""Resetting the database to the sample data."""

from sqlalchemy import Engine

from backend.seed.sample import load_sample
from backend.tables import metadata

__all__ = ["load_sample", "reset"]


def reset(engine: Engine, *, large: bool = False) -> None:
    """Drop and recreate the tables, then load the sample data, all in one transaction.

    It never deletes the database file, because Windows refuses while the app has it open.
    """
    with engine.begin() as conn:
        metadata.drop_all(conn)
        metadata.create_all(conn)
        load_sample(conn)
        if large:
            from backend.seed.large import load_large

            load_large(conn)
