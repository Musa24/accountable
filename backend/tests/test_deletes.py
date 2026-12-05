import pytest
from sqlalchemy import func, insert, select
from sqlalchemy.exc import IntegrityError

from backend.tables import activities, contacts, deals, organizations
from backend.tests.conftest import NOON


@pytest.fixture
def northwind(client, make):
    """An organization with 2 contacts, 2 deals and 9 activities, beside another that must survive."""
    org = make.org(name="Northwind Logistics")
    ana = make.contact(name="Ana Ruiz", organization_id=org["id"])
    ben = make.contact(organization_id=org["id"])
    first = make.deal(org["id"], name="Annual subscription, 40 seats", contact_id=ana["id"])
    second = make.deal(org["id"], contact_id=ana["id"])
    for _ in range(3):
        make.activity(contact_id=ana["id"])
    make.activity(contact_id=ben["id"])
    make.activity(deal_id=first["id"])
    make.activity(deal_id=second["id"])
    client.patch(f"/api/deals/{first['id']}", json={"stage": "qualified"})  # a stage-change entry
    client.patch(f"/api/deals/{first['id']}", json={"stage": "proposal"})  # and another
    make.activity(deal_id=second["id"], type="call")

    other = make.org(name="Survivor")
    other_contact = make.contact(organization_id=other["id"])
    other_deal = make.deal(other["id"], contact_id=other_contact["id"])
    make.activity(contact_id=other_contact["id"])
    make.activity(deal_id=other_deal["id"])
    return {"org": org, "ana": ana, "ben": ben, "first": first, "second": second, "other": other}


def counts(engine):
    with engine.connect() as conn:
        return {t.name: conn.scalar(select(func.count()).select_from(t)) for t in (organizations, contacts, deals, activities)}


def test_organization_preview_counts(client, northwind):
    body = client.get(f"/api/organizations/{northwind['org']['id']}/delete-preview").json()
    assert body == {"name": "Northwind Logistics", "contacts": 2, "deals": 2, "activities": 9}


def test_contact_preview_counts(client, northwind):
    body = client.get(f"/api/contacts/{northwind['ana']['id']}/delete-preview").json()
    assert body == {"name": "Ana Ruiz", "activities": 3, "deals": 2}


def test_deal_preview_counts_include_stage_changes(client, northwind):
    body = client.get(f"/api/deals/{northwind['first']['id']}/delete-preview").json()
    assert body == {"name": "Annual subscription, 40 seats", "activities": 3}


def test_deleting_an_organization_deletes_its_contacts_deals_and_their_activities_only(client, engine, northwind):
    before = counts(engine)
    assert client.delete(f"/api/organizations/{northwind['org']['id']}").status_code == 204
    after = counts(engine)
    assert after == {
        "organizations": before["organizations"] - 1,
        "contacts": before["contacts"] - 2,
        "deals": before["deals"] - 2,
        "activities": before["activities"] - 9,
    }
    assert client.get(f"/api/organizations/{northwind['other']['id']}").status_code == 200


def test_deleting_a_contact_keeps_their_deals_with_no_main_contact(client, engine, northwind):
    before = counts(engine)
    assert client.delete(f"/api/contacts/{northwind['ana']['id']}").status_code == 204
    after = counts(engine)
    assert after["activities"] == before["activities"] - 3
    assert after["deals"] == before["deals"]
    for deal in (northwind["first"], northwind["second"]):
        body = client.get(f"/api/deals/{deal['id']}").json()
        assert body["contact_id"] is None
        assert client.get(f"/api/deals/{deal['id']}/timeline").json()["total"] >= 1


def test_deleting_a_deal_deletes_its_activities_and_stage_changes(client, engine, northwind):
    before = counts(engine)
    assert client.delete(f"/api/deals/{northwind['first']['id']}").status_code == 204
    assert counts(engine)["activities"] == before["activities"] - 3
    assert client.get(f"/api/deals/{northwind['first']['id']}").status_code == 404


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals"])
def test_deleting_or_previewing_a_missing_record_gets_a_404(client, kind):
    assert client.delete(f"/api/{kind}/999").status_code == 404
    assert client.get(f"/api/{kind}/999/delete-preview").status_code == 404


def test_foreign_keys_are_on(engine):
    with pytest.raises(IntegrityError):
        with engine.begin() as conn:
            conn.execute(
                insert(activities).values(type="note", deal_id=999, description="x", occurred_at=NOON)
            )
