from fastapi.testclient import TestClient

from backend.main import create_app


def test_a_change_is_still_there_after_a_restart(tmp_path):
    path = tmp_path / "keep.db"
    with TestClient(create_app(path, seed_if_new=False)) as first:
        org = first.post("/api/organizations", json={"name": "Northwind Logistics"}).json()
        first.patch(f"/api/organizations/{org['id']}", json={"industry": "Logistics"})
    # The first app's engine is gone; a new app opens the same file.
    with TestClient(create_app(path, seed_if_new=False)) as second:
        body = second.get(f"/api/organizations/{org['id']}").json()
    assert body["name"] == "Northwind Logistics"
    assert body["industry"] == "Logistics"
