"""Two writers at once: the second waits for the first instead of failing (plan 1.2, db.py)."""

import threading
import time
from collections.abc import Generator
from contextlib import contextmanager

from sqlalchemy import Engine, update

from backend.seed import reset
from backend.tables import organizations

HOLD = 0.3  # How long the other writer keeps the database locked, in seconds.


@contextmanager
def another_writer(engine: Engine, organization_id: int) -> Generator[None]:
    """Another connection changes a row and keeps its transaction open for HOLD seconds."""
    holding = threading.Event()

    def write_and_wait() -> None:
        with engine.begin() as conn:
            conn.execute(update(organizations).where(organizations.c.id == organization_id).values(notes="held"))
            holding.set()
            time.sleep(HOLD)

    thread = threading.Thread(target=write_and_wait)
    thread.start()
    assert holding.wait(5), "the other writer never started"
    try:
        yield
    finally:
        thread.join()


def test_a_save_waits_for_another_writer_instead_of_failing(client, engine, make):
    org = make.org(name="Northwind Logistics")
    with another_writer(engine, org["id"]):
        started = time.perf_counter()
        response = client.patch(f"/api/organizations/{org['id']}", json={"industry": "Logistics"})
        waited = time.perf_counter() - started
    assert response.status_code == 200, response.text
    assert waited > HOLD / 2
    # It saw the other writer's change, and kept its own.
    assert response.json()["notes"] == "held"
    assert response.json()["industry"] == "Logistics"


def test_a_reset_waits_for_a_save_in_progress(client, engine, make):
    org = make.org(name="Not in the sample")
    with another_writer(engine, org["id"]):
        reset(engine)
    names = [item["name"] for item in client.get("/api/organizations", params={"page_size": 100}).json()["items"]]
    assert "Not in the sample" not in names
    assert len(names) > 10
