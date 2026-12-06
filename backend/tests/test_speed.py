"""Timing checks against the large data set (spec 7.6). Built once per run."""

import statistics
import time

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend.db import make_engine
from backend.main import create_app
from backend.seed import reset
from backend.tables import deals

pytestmark = pytest.mark.speed

PAGE_LIMIT = 0.3
BOARD_LIMIT = 1.0


@pytest.fixture(scope="module")
def large(tmp_path_factory):
    path = tmp_path_factory.mktemp("speed") / "large.db"
    engine = make_engine(path)
    reset(engine, large=True)
    with engine.connect() as conn:
        busiest = conn.execute(
            select(deals.c.contact_id)
            .where(deals.c.contact_id.is_not(None))
            .group_by(deals.c.contact_id)
            .order_by(func.count().desc())
            .limit(1)
        ).scalar_one()
    engine.dispose()
    with TestClient(create_app(path)) as client:
        yield client, busiest


def timed(client, path, **params) -> float:
    """The median of three answers, in seconds."""
    times = []
    for _ in range(3):
        started = time.perf_counter()
        response = client.get(path, params=params)
        times.append(time.perf_counter() - started)
        assert response.status_code == 200, response.text
    return statistics.median(times)


LISTS = {
    "/api/organizations": {"search": "ridge", "sorts": ["name", "open_pipeline", "contact_count"]},
    "/api/contacts": {"search": "okafor", "sorts": ["name", "organization", "status"]},
    "/api/deals": {"search": "renewal", "sorts": ["name", "expected_revenue", "close_date", "organization"]},
}


@pytest.mark.parametrize("path", list(LISTS))
def test_first_page_search_and_sort_under_300_ms(large, path):
    client, _ = large
    assert timed(client, path) < PAGE_LIMIT
    assert timed(client, path, q=LISTS[path]["search"]) < PAGE_LIMIT
    for sort in LISTS[path]["sorts"]:
        assert timed(client, path, sort=sort, order="desc") < PAGE_LIMIT, sort


def test_a_contacts_timeline_under_300_ms(large):
    client, busiest = large
    assert timed(client, f"/api/contacts/{busiest}/timeline") < PAGE_LIMIT


def test_the_pipeline_under_1_second(large):
    client, _ = large
    assert timed(client, "/api/pipeline") < BOARD_LIMIT


def test_the_dashboard_under_1_second(large):
    client, _ = large
    assert timed(client, "/api/dashboard") < BOARD_LIMIT
