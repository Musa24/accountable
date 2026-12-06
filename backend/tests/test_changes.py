"""A change (PATCH) takes any subset of a record's fields. A field left out is left alone, a field that
may be empty is emptied by null, and a field that can't be empty refuses null with its usual message."""

import pytest

from backend.tests.conftest import days


def full_records(make) -> dict[str, dict]:
    """One record of each kind, with every field filled in."""
    org = make.org(website="northwind.example", industry="Logistics", notes="Two offices")
    contact = make.contact(
        email="ana@northwind.example",
        phone="555 0100",
        job_title="Buyer",
        organization_id=org["id"],
        status="qualified",
    )
    deal = make.deal(org["id"], contact_id=contact["id"], stage="proposal", probability=40, close_date=days(20))
    activity = make.activity(contact_id=contact["id"], type="call", follow_up_date=days(3), done=True)
    return {"organizations": org, "contacts": contact, "deals": deal, "activities": activity}


def read(client, kind: str, record: dict) -> dict:
    """The record as the API shows it now. Activities are read from their contact's timeline."""
    if kind == "activities":
        items = client.get(f"/api/contacts/{record['contact_id']}/timeline").json()["items"]
        return next(item for item in items if item["id"] == record["id"])
    return client.get(f"/api/{kind}/{record['id']}").json()


@pytest.mark.parametrize(
    ("kind", "field", "message"),
    [
        ("organizations", "name", "Enter a name"),
        ("contacts", "name", "Enter a name"),
        ("contacts", "status", "Choose lead, qualified or customer"),
        ("deals", "name", "Enter a name"),
        ("deals", "organization_id", "Choose an organization"),
        ("deals", "stage", "Choose a stage"),
        ("deals", "value", "Enter a whole number of dollars, 0 or more"),
        ("deals", "probability", "Enter a whole percent from 0 to 100"),
        ("deals", "close_date", "Enter a close date"),
        ("activities", "type", "Choose note, call or email"),
        ("activities", "description", "Enter a description"),
        ("activities", "occurred_at", "Enter when it happened"),
        ("activities", "done", "Done is either ticked or not"),
    ],
)
def test_a_field_that_cant_be_empty_refuses_null_and_keeps_its_value(client, make, kind, field, message):
    record = full_records(make)[kind]
    before = read(client, kind, record)
    response = client.patch(f"/api/{kind}/{record['id']}", json={field: None})
    assert response.status_code == 422
    assert response.json() == {"errors": {field: message}}
    assert read(client, kind, record) == before


@pytest.mark.parametrize(
    ("kind", "field"),
    [
        ("organizations", "website"),
        ("organizations", "industry"),
        ("organizations", "notes"),
        ("contacts", "email"),
        ("contacts", "phone"),
        ("contacts", "job_title"),
        ("contacts", "organization_id"),
        ("deals", "contact_id"),
        ("activities", "follow_up_date"),
    ],
)
def test_a_field_that_may_be_empty_is_emptied_by_null(client, make, kind, field):
    record = full_records(make)[kind]
    response = client.patch(f"/api/{kind}/{record['id']}", json={field: None})
    assert response.status_code == 200
    assert read(client, kind, record)[field] is None


def test_a_body_that_isnt_json_gets_a_plain_message(client, make):
    org = make.org()
    response = client.patch(
        f"/api/organizations/{org['id']}", content="not json", headers={"content-type": "application/json"}
    )
    assert response.status_code == 422
    assert response.json() == {"errors": {"body": "Send the record as JSON"}}


@pytest.mark.parametrize(
    ("kind", "change"),
    [
        ("organizations", {"name": "Northwind"}),
        ("contacts", {"name": "Ana Lima"}),
        ("deals", {"name": "Renewal"}),
        ("activities", {"description": "Called back"}),
        ("organizations", {}),
        ("contacts", {}),
        ("deals", {}),
        ("activities", {}),
    ],
)
def test_a_change_leaves_the_fields_it_doesnt_send_alone(client, make, kind, change):
    record = full_records(make)[kind]
    before = read(client, kind, record)
    response = client.patch(f"/api/{kind}/{record['id']}", json=change)
    assert response.status_code == 200
    assert read(client, kind, record) == {**before, **change}
