from collections import defaultdict
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, inspect, select

from backend import stages
from backend.db import make_engine
from backend.main import create_app, prepare_database
from backend.seed import reset
from backend.tables import activities, contacts, deals, organizations
from backend.tests.conftest import TODAY

TABLES = (organizations, contacts, deals, activities)


@pytest.fixture
def seeded(tmp_path):
    engine = make_engine(tmp_path / "seeded.db")
    reset(engine)
    yield engine
    engine.dispose()


def rows(engine, table):
    with engine.connect() as conn:
        return [dict(row) for row in conn.execute(select(table).order_by(table.c.id)).mappings()]


def test_counts(seeded):
    orgs, people, all_deals = rows(seeded, organizations), rows(seeded, contacts), rows(seeded, deals)
    assert 13 <= len(orgs) <= 17
    assert 45 <= len(people) <= 55
    assert {p["status"] for p in people} == {"lead", "qualified", "customer"}
    assert 45 <= len(all_deals) <= 55
    assert {d["stage"] for d in all_deals} == set(stages.KEYS)
    late = [d for d in all_deals if stages.is_late(d["stage"], d["close_date"], TODAY)]
    assert len(late) in (3, 4)
    assert len({o["industry"] for o in orgs}) >= 5


def test_main_contacts_are_at_their_deals_organization_and_some_contacts_have_none(seeded):
    people = {p["id"]: p for p in rows(seeded, contacts)}
    for deal in rows(seeded, deals):
        if deal["contact_id"] is not None:
            assert people[deal["contact_id"]]["organization_id"] == deal["organization_id"]
    assert any(p["organization_id"] is None for p in people.values())


def test_each_deals_history_leads_to_its_stage(seeded):
    entries = defaultdict(list)
    for entry in rows(seeded, activities):
        if entry["type"] == "stage_change":
            entries[entry["deal_id"]].append(entry)
    for deal in rows(seeded, deals):
        history = sorted(entries[deal["id"]], key=lambda e: e["occurred_at"])
        assert deal["created_at"] <= (history[0]["occurred_at"] if history else deal["created_at"])
        reached = history[0]["from_stage"] if history else deal["stage"]
        for before, after in zip(history, history[1:]):
            assert before["to_stage"] == after["from_stage"]
        for entry in history:
            reached = stages.furthest(reached, entry["to_stage"])
        if history:
            assert history[-1]["to_stage"] == deal["stage"]
        assert deal["furthest_stage"] == stages.furthest(reached, deal["stage"])
        assert deal["probability"] == stages.usual_probability(deal["stage"])
        if not stages.is_open(deal["stage"]):
            # Moving to Won or Lost set the close date to that day.
            assert history, deal["name"]
            assert deal["close_date"] == history[-1]["occurred_at"].astimezone().date()


def test_won_and_lost_deals_spread_over_the_last_12_months(seeded):
    closed = [d for d in rows(seeded, deals) if not stages.is_open(d["stage"])]
    months = {(d["close_date"].year, d["close_date"].month) for d in closed if d["stage"] == "won"}
    assert len(months) >= 10
    assert all(d["close_date"] <= TODAY for d in closed)
    assert all(d["close_date"] > TODAY - timedelta(days=366) for d in closed)


def test_follow_ups_overdue_due_soon_later_and_done(seeded):
    follow_ups = [a for a in rows(seeded, activities) if a["follow_up_date"] is not None]
    to_do = [a for a in follow_ups if not a["done"]]
    assert any(a["follow_up_date"] < TODAY for a in to_do)
    assert any(TODAY <= a["follow_up_date"] <= TODAY + timedelta(days=7) for a in to_do)
    assert any(a["follow_up_date"] > TODAY + timedelta(days=7) for a in to_do)
    assert any(a["done"] for a in follow_ups)


def test_most_contacts_and_deals_have_activities(seeded):
    logged = [a for a in rows(seeded, activities) if a["type"] != "stage_change"]
    on_contacts = {a["contact_id"] for a in logged if a["contact_id"]}
    on_deals = {a["deal_id"] for a in logged if a["deal_id"]}
    assert len(on_contacts) > len(rows(seeded, contacts)) / 2
    assert len(on_deals) > len(rows(seeded, deals)) / 2


def test_every_website_and_email_ends_in_example(seeded):
    assert all(o["website"].endswith(".example") for o in rows(seeded, organizations))
    assert all(p["email"].endswith(".example") for p in rows(seeded, contacts) if p["email"])


def test_two_runs_on_the_same_day_give_the_same_records(seeded, tmp_path):
    other = make_engine(tmp_path / "again.db")
    reset(other)
    for table in TABLES:
        assert rows(other, table) == rows(seeded, table)
    other.dispose()


def test_the_reset_brings_back_the_sample_data_after_changes_and_deletes(tmp_path):
    path = tmp_path / "reset.db"
    engine = make_engine(path)
    reset(engine)
    original = {t.name: rows(engine, t) for t in TABLES}
    with TestClient(create_app(path)) as client:
        first = client.get("/api/organizations").json()["items"][0]
        client.delete(f"/api/organizations/{first['id']}")
        client.post("/api/organizations", json={"name": "Not in the sample"})
    assert rows(engine, organizations) != original["organizations"]
    reset(engine)
    assert {t.name: rows(engine, t) for t in TABLES} == original
    engine.dispose()


def test_start_up_seeds_a_new_database_and_leaves_an_existing_one_alone(tmp_path):
    path = tmp_path / "startup.db"
    with TestClient(create_app(path)) as client:
        assert client.get("/api/organizations").json()["total"] > 10
        for item in client.get("/api/organizations", params={"page_size": 100}).json()["items"]:
            client.delete(f"/api/organizations/{item['id']}")
        assert client.get("/api/organizations").json()["total"] == 0
    with TestClient(create_app(path)) as client:
        assert client.get("/api/organizations").json()["total"] == 0


def test_a_first_start_that_stops_part_way_seeds_again_next_time(tmp_path, monkeypatch):
    import backend.seed

    load_sample = backend.seed.load_sample

    def stops_part_way(conn):
        load_sample(conn)
        raise KeyboardInterrupt  # Ctrl+C while the sample data loads

    engine = make_engine(tmp_path / "first.db")
    monkeypatch.setattr(backend.seed, "load_sample", stops_part_way)
    with pytest.raises(KeyboardInterrupt):
        prepare_database(engine, seed_if_new=True)
    monkeypatch.setattr(backend.seed, "load_sample", load_sample)
    prepare_database(engine, seed_if_new=True)
    assert 13 <= len(rows(engine, organizations)) <= 17
    engine.dispose()


def test_start_up_adds_an_index_an_older_database_is_missing(tmp_path):
    engine = make_engine(tmp_path / "older.db")
    prepare_database(engine, seed_if_new=False)
    with engine.begin() as conn:
        index = next(i for i in deals.indexes if i.name == "ix_deals_probability")
        index.drop(conn)
    prepare_database(engine, seed_if_new=False)
    assert "ix_deals_probability" in {i["name"] for i in inspect(engine).get_indexes("deals")}
    engine.dispose()


def test_large_adds_up_to_the_targets(tmp_path):
    engine = make_engine(tmp_path / "large.db")
    reset(engine, large=True)
    with engine.connect() as conn:
        counts = {t.name: conn.scalar(select(func.count()).select_from(t)) for t in TABLES}
        open_deals = conn.scalar(select(func.count()).where(deals.c.stage.in_(stages.OPEN)))
        due = conn.scalar(
            select(func.count()).where(
                activities.c.follow_up_date <= TODAY + timedelta(days=7), activities.c.done.is_(False)
            )
        )
    assert counts == {"organizations": 3000, "contacts": 3000, "deals": 3000, "activities": 20000}
    assert 200 <= open_deals <= 500
    assert 10 <= due <= 100
    engine.dispose()
