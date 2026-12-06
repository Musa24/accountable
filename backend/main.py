"""The FastAPI app."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from sqlalchemy import Engine, inspect

from backend import errors
from backend.db import make_engine
from backend.routers import activities, contacts, dashboard, deals, meta, organizations, pipeline
from backend.tables import metadata


def prepare_database(engine: Engine, seed_if_new: bool) -> None:
    """Create the tables, and load the sample data if the database is new.

    One transaction, so a first start stopped part way (Ctrl+C) leaves no tables behind,
    and the next start still sees a new database and loads the sample data.
    """
    with engine.begin() as conn:
        is_new = not inspect(conn).has_table("organizations")
        metadata.create_all(conn)
        # create_all skips tables that exist, with their indexes, so add any index an older database lacks.
        for table in metadata.sorted_tables:
            for index in table.indexes:
                index.create(conn, checkfirst=True)
        if is_new and seed_if_new:
            from backend import seed

            seed.load_sample(conn)


def create_app(db_path: Path | None = None, *, seed_if_new: bool = True) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        engine = make_engine(db_path)
        prepare_database(engine, seed_if_new)
        app.state.engine = engine
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    errors.install(app)
    for module in (meta, organizations, contacts, deals, activities, pipeline, dashboard):
        app.include_router(module.router, prefix="/api")
    return app


app = create_app()
