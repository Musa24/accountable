import pytest

from backend.tests.conftest import NOON, days


def test_an_activity_needs_exactly_one_of_contact_and_deal(client, make):
    contact, deal = make.contact(), make.deal()
    base = {"type": "call", "description": "Called", "occurred_at": NOON.isoformat()}
    neither = client.post("/api/activities", json=base)
    both = client.post("/api/activities", json={**base, "contact_id": contact["id"], "deal_id": deal["id"]})
    assert neither.status_code == 422 and both.status_code == 422
    assert make.activity(contact_id=contact["id"])["contact_name"] == contact["name"]
    assert make.activity(deal_id=deal["id"])["deal_name"] == deal["name"]


@pytest.mark.parametrize(
    ("field", "message"), [("contact_id", "That contact doesn't exist"), ("deal_id", "That deal doesn't exist")]
)
def test_an_activity_on_a_missing_record_is_refused(client, field, message):
    body = {"type": "note", "description": "x", "occurred_at": NOON.isoformat(), field: 999}
    response = client.post("/api/activities", json=body)
    assert response.status_code == 422
    assert response.json() == {"errors": {field: message}}


def stage_entry(client, make):
    deal = make.deal()
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    items = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]
    return deal, next(i for i in items if i["type"] == "stage_change")


def test_a_stage_change_entry_cant_be_added_by_hand(client, make):
    deal = make.deal()
    response = client.post(
        "/api/activities",
        json={"type": "stage_change", "deal_id": deal["id"], "description": "x", "occurred_at": NOON.isoformat()},
    )
    assert response.status_code == 409
    assert "error" in response.json()


def test_a_stage_change_entry_cant_be_changed_or_deleted(client, make):
    _, entry = stage_entry(client, make)
    changed = client.patch(f"/api/activities/{entry['id']}", json={"description": "Rewritten"})
    deleted = client.delete(f"/api/activities/{entry['id']}")
    assert changed.status_code == 409 and deleted.status_code == 409


def test_a_note_cant_become_a_stage_change(client, make):
    note = make.activity(deal_id=make.deal()["id"])
    assert client.patch(f"/api/activities/{note['id']}", json={"type": "stage_change"}).status_code == 409


def test_an_activity_cant_move_to_another_record(client, make):
    first, second = make.contact(), make.contact()
    deal = make.deal()
    activity = make.activity(contact_id=first["id"])
    assert client.patch(f"/api/activities/{activity['id']}", json={"contact_id": second["id"]}).status_code == 409
    assert (
        client.patch(f"/api/activities/{activity['id']}", json={"contact_id": None, "deal_id": deal["id"]}).status_code
        == 409
    )
    same = client.patch(f"/api/activities/{activity['id']}", json={"contact_id": first["id"], "description": "Same"})
    assert same.status_code == 200


def test_done_needs_a_follow_up_date(client, make):
    contact = make.contact()
    body = {
        "type": "call",
        "contact_id": contact["id"],
        "description": "x",
        "occurred_at": NOON.isoformat(),
        "done": True,
    }
    assert client.post("/api/activities", json=body).status_code == 422
    activity = make.activity(contact_id=contact["id"])
    response = client.patch(f"/api/activities/{activity['id']}", json={"done": True})
    assert response.status_code == 422
    assert "done" in response.json()["errors"]


def test_clearing_the_follow_up_date_clears_done(client, make):
    activity = make.activity(contact_id=make.contact()["id"], follow_up_date=days(3))
    ticked = client.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert ticked["done"] is True
    cleared = client.patch(f"/api/activities/{activity['id']}", json={"follow_up_date": None}).json()
    assert cleared["follow_up_date"] is None
    assert cleared["done"] is False


def test_unticking_done(client, make):
    activity = make.activity(contact_id=make.contact()["id"], follow_up_date=days(3), done=True)
    assert activity["done"] is True
    assert client.patch(f"/api/activities/{activity['id']}", json={"done": False}).json()["done"] is False


@pytest.mark.parametrize(
    ("field", "message"), [("description", "Enter a description"), ("occurred_at", "Enter when it happened")]
)
def test_description_and_when_are_required(client, make, field, message):
    contact = make.contact()
    body = {"type": "note", "contact_id": contact["id"], "description": "x", "occurred_at": NOON.isoformat()}
    missing = client.post("/api/activities", json={k: v for k, v in body.items() if k != field})
    blank = client.post("/api/activities", json={**body, field: ""})
    assert missing.status_code == 422 and missing.json()["errors"][field] == message
    assert blank.status_code == 422 and blank.json()["errors"][field] == message


def test_type_must_be_note_call_or_email(client, make):
    contact = make.contact()
    body = {"type": "meeting", "contact_id": contact["id"], "description": "x", "occurred_at": NOON.isoformat()}
    response = client.post("/api/activities", json=body)
    assert response.json()["errors"]["type"] == "Choose note, call or email"


def test_times_come_back_in_utc_with_their_zone(make):
    activity = make.activity(contact_id=make.contact()["id"], occurred_at="2026-12-05T09:30:00-05:00")
    assert activity["occurred_at"] in ("2026-12-05T14:30:00Z", "2026-12-05T14:30:00+00:00")


def test_changing_when_it_happened_keeps_the_new_time_in_utc(client, make):
    activity = make.activity(contact_id=make.contact()["id"])
    response = client.patch(f"/api/activities/{activity['id']}", json={"occurred_at": "2026-12-04T09:30:00-05:00"})
    assert response.status_code == 200
    assert response.json()["occurred_at"] in ("2026-12-04T14:30:00Z", "2026-12-04T14:30:00+00:00")


def test_editing_and_deleting_a_note(client, make):
    note = make.activity(contact_id=make.contact()["id"])
    edited = client.patch(
        f"/api/activities/{note['id']}", json={"type": "email", "description": "Sent the deck"}
    ).json()
    assert edited["type"] == "email" and edited["description"] == "Sent the deck"
    assert client.delete(f"/api/activities/{note['id']}").status_code == 204
    assert client.patch(f"/api/activities/{note['id']}", json={"description": "x"}).status_code == 404
