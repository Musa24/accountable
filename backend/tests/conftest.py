from datetime import date, datetime, timedelta
from itertools import count

import pytest
from fastapi.testclient import TestClient

from backend import clock
from backend.main import create_app

# Saturday, December 5, 2026, at noon on this computer.
TODAY = date(2026, 12, 5)
NOON = datetime(2026, 12, 5, 12, 0).astimezone()


def days(n: int) -> str:
    """Today plus n days, as the API writes dates."""
    return (TODAY + timedelta(days=n)).isoformat()


@pytest.fixture(autouse=True)
def fixed_clock():
    clock.fix(NOON)
    yield
    clock.fix(None)


@pytest.fixture
def app(tmp_path):
    return create_app(tmp_path / "test.db", seed_if_new=False)


@pytest.fixture
def client(app):
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def engine(client):
    return client.app.state.engine


class Make:
    """Creates records through the API, failing the test if the API refuses."""

    def __init__(self, client: TestClient):
        self.client = client
        self.numbers = count(1)

    def _post(self, path: str, body: dict) -> dict:
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def org(self, **fields) -> dict:
        return self._post("/api/organizations", {"name": f"Org {next(self.numbers)}", **fields})

    def contact(self, **fields) -> dict:
        return self._post("/api/contacts", {"name": f"Contact {next(self.numbers)}", **fields})

    def deal(self, organization_id: int | None = None, **fields) -> dict:
        if organization_id is None:
            organization_id = self.org()["id"]
        body = {"name": f"Deal {next(self.numbers)}", "organization_id": organization_id, "value": 10_000, **fields}
        return self._post("/api/deals", body)

    def activity(self, **fields) -> dict:
        body = {"type": "note", "description": "Talked", "occurred_at": NOON.isoformat(), **fields}
        return self._post("/api/activities", body)


@pytest.fixture
def make(client) -> Make:
    return Make(client)
