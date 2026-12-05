from datetime import timedelta

from backend.tests.conftest import NOON


def at(hours: int) -> str:
    return (NOON - timedelta(hours=hours)).isoformat()


def timeline(client, kind, record_id, **params):
    response = client.get(f"/api/{kind}/{record_id}/timeline", params=params)
    assert response.status_code == 200, response.text
    return response.json()


def test_a_deals_timeline_holds_its_activities_and_stage_changes_newest_first(client, make):
    deal = make.deal()
    old = make.activity(deal_id=deal["id"], description="Old note", occurred_at=at(48))
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})  # at noon
    call = make.activity(deal_id=deal["id"], type="call", description="Earlier call", occurred_at=at(2))
    items = timeline(client, "deals", deal["id"])["items"]
    assert [i["type"] for i in items] == ["stage_change", "call", "note"]
    assert items[0]["from_stage"] == "new" and items[0]["to_stage"] == "qualified"
    assert [i["id"] for i in items[1:]] == [call["id"], old["id"]]


def test_a_contacts_timeline_holds_their_own_and_their_deals_activities(client, make):
    org = make.org()
    ana = make.contact(name="Ana Ruiz", organization_id=org["id"])
    other = make.contact(organization_id=org["id"])
    theirs = make.deal(org["id"], contact_id=ana["id"], name="Annual subscription")
    not_theirs = make.deal(org["id"], contact_id=other["id"])
    own = make.activity(contact_id=ana["id"], description="Own note", occurred_at=at(5))
    on_deal = make.activity(deal_id=theirs["id"], description="Deal note", occurred_at=at(1))
    make.activity(deal_id=not_theirs["id"], description="Not hers", occurred_at=at(1))
    make.activity(contact_id=other["id"], description="Not hers either", occurred_at=at(1))
    items = timeline(client, "contacts", ana["id"])["items"]
    assert [i["id"] for i in items] == [on_deal["id"], own["id"]]
    assert items[0]["deal_id"] == theirs["id"]
    assert items[0]["deal_name"] == "Annual subscription"
    assert items[1]["deal_id"] is None


def test_changing_a_deals_main_contact_moves_its_entries_to_the_new_contact(client, make):
    org = make.org()
    ana, ben = make.contact(organization_id=org["id"]), make.contact(organization_id=org["id"])
    deal = make.deal(org["id"], contact_id=ana["id"])
    note = make.activity(deal_id=deal["id"])
    assert [i["id"] for i in timeline(client, "contacts", ana["id"])["items"]] == [note["id"]]
    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": ben["id"]})
    assert timeline(client, "contacts", ana["id"])["items"] == []
    assert [i["id"] for i in timeline(client, "contacts", ben["id"])["items"]] == [note["id"]]


def test_offset_and_limit_page_through_30_at_a_time(client, make):
    contact = make.contact()
    made = [make.activity(contact_id=contact["id"], occurred_at=at(i))["id"] for i in range(65)]
    first = timeline(client, "contacts", contact["id"])
    assert first["total"] == 65 and first["limit"] == 30
    assert [i["id"] for i in first["items"]] == made[:30]
    second = timeline(client, "contacts", contact["id"], offset=30)
    third = timeline(client, "contacts", contact["id"], offset=60)
    assert [i["id"] for i in second["items"]] == made[30:60]
    assert [i["id"] for i in third["items"]] == made[60:]


def test_entries_at_the_same_moment_keep_a_steady_order(client, make):
    contact = make.contact()
    made = [make.activity(contact_id=contact["id"], occurred_at=at(1))["id"] for _ in range(3)]
    assert [i["id"] for i in timeline(client, "contacts", contact["id"])["items"]] == list(reversed(made))


def test_a_missing_records_timeline_gets_a_404(client):
    assert client.get("/api/deals/999/timeline").status_code == 404
    assert client.get("/api/contacts/999/timeline").status_code == 404
