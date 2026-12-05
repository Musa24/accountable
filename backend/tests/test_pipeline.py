from backend.tests.conftest import days


def board(client):
    response = client.get("/api/pipeline")
    assert response.status_code == 200
    return response.json()


def column(body, stage):
    return next(c for c in body["columns"] if c["stage"] == stage)


def test_six_columns_in_order(client):
    body = board(client)
    assert [c["stage"] for c in body["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert [c["open"] for c in body["columns"]] == [True, True, True, True, False, False]


def test_cards_in_position_order(client, make):
    org = make.org()
    bottom = make.deal(org["id"], stage="qualified")
    top = make.deal(org["id"], stage="qualified")
    assert [card["id"] for card in column(board(client), "qualified")["cards"]] == [top["id"], bottom["id"]]


def test_open_columns_show_every_deal_and_closed_ones_the_last_90_days(client, make):
    make.deal(name="Old but open", stage="new", close_date=days(-400))
    make.deal(name="Won 90 days ago", stage="won", close_date=days(-90))
    make.deal(name="Won 91 days ago", stage="won", close_date=days(-91))
    make.deal(name="Lost 90 days ago", stage="lost", close_date=days(-90))
    make.deal(name="Lost 91 days ago", stage="lost", close_date=days(-91))
    body = board(client)
    assert [c["name"] for c in column(body, "new")["cards"]] == ["Old but open"]
    assert [c["name"] for c in column(body, "won")["cards"]] == ["Won 90 days ago"]
    assert [c["name"] for c in column(body, "lost")["cards"]] == ["Lost 90 days ago"]


def test_column_totals_cover_the_cards_shown_and_board_totals_open_deals_only(client, make):
    make.deal(stage="new", value=10_000)  # 1,000 expected
    make.deal(stage="new", value=5_005)  # 500.5 expected
    make.deal(stage="proposal", value=20_001)  # 10,000.5 expected
    make.deal(stage="won", value=40_000)
    make.deal(stage="won", value=99_000, close_date=days(-200))  # not shown
    make.deal(stage="lost", value=7_000)
    body = board(client)
    new = column(body, "new")
    assert (new["count"], new["value"], new["expected_revenue"]) == (2, 15_005, 1_501)
    won = column(body, "won")
    assert (won["count"], won["value"], won["expected_revenue"]) == (1, 40_000, None)
    assert column(body, "lost")["value"] == 7_000
    # Rounded once at the end: 11,501 (1,000 + 500.5 + 10,000.5).
    assert body["totals"] == {"count": 3, "value": 35_006, "expected_revenue": 11_501}


def test_cards_carry_what_the_board_shows(client, make):
    org = make.org(name="Vela Biotech")
    make.deal(org["id"], name="Pilot program", stage="new", value=35_000, close_date=days(-7))
    card = column(board(client), "new")["cards"][0]
    assert card["name"] == "Pilot program"
    assert card["organization_name"] == "Vela Biotech"
    assert card["value"] == 35_000
    assert card["close_date"] == days(-7)
    assert card["late"] is True and card["days_late"] == 7
    assert card["probability"] == 10
