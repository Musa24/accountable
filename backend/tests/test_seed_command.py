"""The seed command, python -m backend.seed [--large], which npm run seed runs (spec 9)."""

import re
import runpy
import sys
from datetime import timedelta

import pytest
from sqlalchemy import delete, func, select

from backend import stages
from backend.db import make_engine
from backend.seed import reset
from backend.tables import activities, contacts, deals, organizations
from backend.tests.conftest import TODAY

TABLES = (organizations, contacts, deals, activities)


@pytest.fixture
def database(tmp_path, monkeypatch):
    """The database the command works on, chosen the way npm run dev and the e2e tests choose theirs."""
    path = tmp_path / "local.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    return path


def seed(monkeypatch, capsys, *args: str) -> str:
    """Run python -m backend.seed with these arguments, check it succeeded and return what it printed."""
    monkeypatch.setattr(sys, "argv", ["backend.seed", *args])
    with pytest.raises(SystemExit) as finished:
        runpy.run_module("backend.seed", run_name="__main__", alter_sys=True)
    assert finished.value.code == 0
    return capsys.readouterr().out


def rows(engine, table):
    with engine.connect() as conn:
        return [dict(row) for row in conn.execute(select(table).order_by(table.c.id)).mappings()]


def count(engine, statement) -> int:
    with engine.connect() as conn:
        return conn.execute(statement).scalar_one()


def test_seed_puts_back_the_sample_data_and_says_where(database, monkeypatch, capsys, tmp_path):
    engine = make_engine(database)
    reset(engine)
    with engine.begin() as conn:
        conn.execute(delete(activities))
        conn.execute(delete(deals))
    assert count(engine, select(func.count()).select_from(deals)) == 0

    output = seed(monkeypatch, capsys)

    assert re.fullmatch(rf"Loaded the sample data into {re.escape(str(database))} in \d+\.\ds\n", output)
    expected = make_engine(tmp_path / "expected.db")
    reset(expected)
    for table in TABLES:
        assert rows(engine, table) == rows(expected, table), table.name
    expected.dispose()
    engine.dispose()


def test_seed_large_adds_records_up_to_the_speed_targets(database, monkeypatch, capsys):
    output = seed(monkeypatch, capsys, "--large")

    assert output.startswith(f"Loaded the sample data and the large data set into {database} in ")
    engine = make_engine(database)
    counts = {t.name: count(engine, select(func.count()).select_from(t)) for t in TABLES}
    open_deals = count(engine, select(func.count()).where(deals.c.stage.in_(stages.OPEN)))
    due = count(
        engine,
        select(func.count()).where(
            activities.c.follow_up_date <= TODAY + timedelta(days=7), activities.c.done.is_(False)
        ),
    )
    assert counts == {"organizations": 3000, "contacts": 3000, "deals": 3000, "activities": 20000}
    assert 200 <= open_deals <= 500
    assert 10 <= due <= 100
    engine.dispose()
