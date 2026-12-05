import pytest

from backend.tests.conftest import days


def stage_entries(client, deal_id):
    items = client.get(f"/api/deals/{deal_id}/timeline").json()["items"]
    return [(i["from_stage"], i["to_stage"]) for i in items if i["type"] == "stage_change"]


def pipeline_column(client, stage):
    board = client.get("/api/pipeline").json()
    return next(c for c in board["columns"] if c["stage"] == stage)


# Adding


def test_a_new_deal_has_the_defaults(client, make):
    deal = make.deal()
    assert deal["stage"] == "new"
    assert deal["probability"] == 10
    assert deal["close_date"] == days(30)
    assert deal["furthest_stage"] == "new"
    assert deal["expected_revenue"] == 1000
    assert deal["late"] is False
    assert stage_entries(client, deal["id"]) == []


def test_a_new_deal_goes_to_the_top_of_its_column(client, make):
    org = make.org()
    first = make.deal(org["id"])
    second = make.deal(org["id"])
    assert [card["id"] for card in pipeline_column(client, "new")["cards"]] == [second["id"], first["id"]]


def test_a_deal_added_at_proposal_has_reached_proposal(make):
    deal = make.deal(stage="proposal")
    assert deal["furthest_stage"] == "proposal"
    assert deal["probability"] == 50


def test_a_deal_added_at_won_is_100_percent_and_closes_today(make):
    deal = make.deal(stage="won", probability=40)
    assert deal["probability"] == 100
    assert deal["close_date"] == days(0)
    assert deal["furthest_stage"] == "won"
    assert deal["expected_revenue"] is None


def test_a_deal_added_at_lost_is_0_percent_closes_today_and_reached_new(make):
    deal = make.deal(stage="lost")
    assert deal["probability"] == 0
    assert deal["close_date"] == days(0)
    assert deal["furthest_stage"] == "new"


def test_explicit_values_are_kept_on_add(make):
    deal = make.deal(stage="qualified", probability=40, close_date=days(10))
    assert deal["probability"] == 40
    assert deal["close_date"] == days(10)


# Changing the stage, by each route


def change_by_form(client, deal, stage):
    body = {k: deal[k] for k in ("name", "organization_id", "contact_id", "value", "close_date")}
    response = client.patch(f"/api/deals/{deal['id']}", json={**body, "stage": stage})
    assert response.status_code == 200, response.text
    return response.json()


def change_by_menu(client, deal, stage):
    response = client.patch(f"/api/deals/{deal['id']}", json={"stage": stage})
    assert response.status_code == 200, response.text
    return response.json()


def change_by_move(client, deal, stage):
    response = client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage})
    assert response.status_code == 200, response.text
    return response.json()


ROUTES = [change_by_form, change_by_menu, change_by_move]


@pytest.mark.parametrize("route", ROUTES)
def test_a_stage_change_sets_the_usual_probability_writes_one_entry_and_raises_furthest(client, make, route):
    deal = make.deal(stage="qualified")
    changed = route(client, deal, "negotiation")
    assert changed["stage"] == "negotiation"
    assert changed["probability"] == 75
    assert changed["furthest_stage"] == "negotiation"
    assert stage_entries(client, deal["id"]) == [("qualified", "negotiation")]


@pytest.mark.parametrize("route", ROUTES)
def test_moving_back_keeps_the_furthest_stage(client, make, route):
    deal = make.deal(stage="negotiation")
    changed = route(client, deal, "qualified")
    assert changed["furthest_stage"] == "negotiation"
    assert changed["probability"] == 25


# The menu and the board send only the stage. The form sends the close date it shows,
# which it fills in with today on choosing Won or Lost (tested below and in DealForm.test.tsx).
@pytest.mark.parametrize("route", [change_by_menu, change_by_move])
def test_moving_to_won_sets_100_percent_and_closes_today(client, make, route):
    deal = make.deal(stage="proposal", close_date=days(20))
    changed = route(client, deal, "won")
    assert changed["probability"] == 100
    assert changed["close_date"] == days(0)
    assert changed["furthest_stage"] == "won"


@pytest.mark.parametrize("route", [change_by_menu, change_by_move])
def test_moving_to_lost_sets_0_percent_closes_today_and_keeps_furthest(client, make, route):
    deal = make.deal(stage="proposal", close_date=days(20))
    changed = route(client, deal, "lost")
    assert changed["probability"] == 0
    assert changed["close_date"] == days(0)
    assert changed["furthest_stage"] == "proposal"


def test_the_form_moving_to_won_keeps_the_close_date_it_sends(client, make):
    deal = make.deal(stage="proposal", close_date=days(20))
    changed = change_by_form(client, {**deal, "close_date": days(0)}, "won")
    assert changed["close_date"] == days(0)
    assert changed["probability"] == 100


def test_a_close_date_cant_be_emptied(client, make):
    deal = make.deal()
    response = client.patch(f"/api/deals/{deal['id']}", json={"close_date": None})
    assert response.status_code == 422
    assert response.json()["errors"]["close_date"] == "Enter a close date"


def test_a_close_date_sent_with_won_is_kept(client, make):
    deal = make.deal(stage="negotiation")
    changed = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won", "close_date": days(-3)}).json()
    assert changed["close_date"] == days(-3)
    assert changed["probability"] == 100


def test_moving_back_to_an_open_stage_keeps_the_close_date_and_shows_late(client, make, fixed_clock):
    deal = make.deal(stage="won", close_date=days(-10))
    reopened = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "negotiation"}).json()
    assert reopened["close_date"] == days(-10)
    assert reopened["late"] is True
    assert reopened["days_late"] == 10
    assert reopened["furthest_stage"] == "won"


def test_a_probability_set_by_hand_is_kept_until_the_stage_changes(client, make):
    deal = make.deal(stage="proposal")
    hand = client.patch(f"/api/deals/{deal['id']}", json={"probability": 65}).json()
    assert hand["probability"] == 65
    renamed = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed", "value": 20_000}).json()
    assert renamed["probability"] == 65
    moved = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}).json()
    assert moved["probability"] == 75


def test_a_stage_change_with_an_explicit_probability_keeps_it(client, make):
    deal = make.deal(stage="qualified")
    changed = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 60}).json()
    assert changed["probability"] == 60
    assert stage_entries(client, deal["id"]) == [("qualified", "proposal")]


def test_won_is_always_100_and_lost_always_0(client, make):
    won = make.deal(stage="won")
    assert client.patch(f"/api/deals/{won['id']}", json={"probability": 30}).json()["probability"] == 100
    assert client.patch(f"/api/deals/{won['id']}", json={"stage": "lost", "probability": 30}).json()["probability"] == 0
    lost = make.deal(stage="lost")
    assert client.patch(f"/api/deals/{lost['id']}", json={"probability": 55}).json()["probability"] == 0


def test_a_closed_deal_close_date_can_still_be_edited(client, make):
    deal = make.deal(stage="won")
    assert client.patch(f"/api/deals/{deal['id']}", json={"close_date": days(-40)}).json()["close_date"] == days(-40)


def test_a_patch_that_doesnt_change_the_stage_writes_no_entry(client, make):
    deal = make.deal(stage="proposal")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "name": "Same stage"})
    client.patch(f"/api/deals/{deal['id']}", json={"value": 99})
    assert stage_entries(client, deal["id"]) == []


def test_a_stage_change_puts_the_card_at_the_top_of_its_new_column(client, make):
    org = make.org()
    waiting = make.deal(org["id"], stage="proposal")
    moving = make.deal(org["id"], stage="qualified")
    client.patch(f"/api/deals/{moving['id']}", json={"stage": "proposal"})
    ids = [card["id"] for card in pipeline_column(client, "proposal")["cards"]]
    assert ids == [moving["id"], waiting["id"]]


def test_every_stage_change_is_one_entry(client, make):
    deal = make.deal()
    for stage in ["qualified", "proposal", "won", "negotiation"]:
        client.patch(f"/api/deals/{deal['id']}", json={"stage": stage})
    assert stage_entries(client, deal["id"]) == [
        ("won", "negotiation"),
        ("proposal", "won"),
        ("qualified", "proposal"),
        ("new", "qualified"),
    ]


# Linked records


def test_the_main_contact_must_be_at_the_organization_on_add(client, make):
    org, other = make.org(), make.org()
    elsewhere = make.contact(organization_id=other["id"])
    nobody = make.contact()
    for contact in (elsewhere, nobody):
        response = client.post(
            "/api/deals", json={"name": "X", "organization_id": org["id"], "value": 1, "contact_id": contact["id"]}
        )
        assert response.status_code == 422
        assert "contact_id" in response.json()["errors"]
    here = make.contact(organization_id=org["id"])
    assert make.deal(org["id"], contact_id=here["id"])["contact_name"] == here["name"]


def test_the_main_contact_must_be_at_the_organization_on_change(client, make):
    org, other = make.org(), make.org()
    deal = make.deal(org["id"])
    elsewhere = make.contact(organization_id=other["id"])
    response = client.patch(f"/api/deals/{deal['id']}", json={"contact_id": elsewhere["id"]})
    assert response.status_code == 422
    assert "contact_id" in response.json()["errors"]


def test_changing_the_organization_without_clearing_the_contact_is_refused(client, make):
    org, other = make.org(), make.org()
    here = make.contact(organization_id=org["id"])
    deal = make.deal(org["id"], contact_id=here["id"])
    refused = client.patch(f"/api/deals/{deal['id']}", json={"organization_id": other["id"]})
    assert refused.status_code == 422
    assert "contact_id" in refused.json()["errors"]
    cleared = client.patch(f"/api/deals/{deal['id']}", json={"organization_id": other["id"], "contact_id": None})
    assert cleared.status_code == 200
    assert cleared.json()["organization_name"] == other["name"]


def test_a_missing_organization_is_refused(client):
    response = client.post("/api/deals", json={"name": "X", "organization_id": 999, "value": 1})
    assert response.status_code == 422
    assert "organization_id" in response.json()["errors"]


# Field rules


@pytest.mark.parametrize("value", [-1, 12.5, "lots", None])
def test_value_must_be_a_whole_number_of_0_or_more(client, make, value):
    org = make.org()
    response = client.post("/api/deals", json={"name": "X", "organization_id": org["id"], "value": value})
    assert response.status_code == 422
    assert response.json()["errors"]["value"] == "Enter a whole number of dollars, 0 or more"


def test_value_of_0_is_fine(make):
    assert make.deal(value=0)["value"] == 0


@pytest.mark.parametrize("probability", [-1, 101, 50.5])
def test_probability_must_be_0_to_100(client, make, probability):
    deal = make.deal()
    response = client.patch(f"/api/deals/{deal['id']}", json={"probability": probability})
    assert response.status_code == 422
    assert response.json()["errors"]["probability"] == "Enter a whole percent from 0 to 100"


@pytest.mark.parametrize("name", ["", "   ", None])
def test_name_is_required(client, make, name):
    org = make.org()
    response = client.post("/api/deals", json={"name": name, "organization_id": org["id"], "value": 1})
    assert response.status_code == 422
    assert response.json()["errors"]["name"] == "Enter a name"


def test_a_missing_name_and_value_each_get_a_message(client):
    response = client.post("/api/deals", json={})
    assert response.status_code == 422
    errors = response.json()["errors"]
    assert errors["name"] == "Enter a name"
    assert errors["value"] == "Enter a whole number of dollars, 0 or more"
    assert errors["organization_id"] == "Choose an organization"


def test_names_over_200_characters_are_refused(client, make):
    org = make.org()
    response = client.post("/api/deals", json={"name": "x" * 201, "organization_id": org["id"], "value": 1})
    assert response.status_code == 422
    assert "200" in response.json()["errors"]["name"]


def test_an_unknown_stage_is_refused(client, make):
    deal = make.deal()
    response = client.patch(f"/api/deals/{deal['id']}", json={"stage": "maybe"})
    assert response.status_code == 422
    assert response.json()["errors"]["stage"] == "Choose a stage"


def test_a_missing_deal_gets_a_404(client):
    response = client.get("/api/deals/999")
    assert response.status_code == 404
    assert response.json() == {"error": "Deal not found"}
    assert client.patch("/api/deals/999", json={"name": "X"}).status_code == 404
