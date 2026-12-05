from sqlalchemy import select

from backend.tables import activities, deals


def column_ids(client, stage):
    board = client.get("/api/pipeline").json()
    return [card["id"] for card in next(c for c in board["columns"] if c["stage"] == stage)["cards"]]


def move(client, deal_id, stage, before=None):
    body = {"stage": stage} if before is None else {"stage": stage, "before_deal_id": before}
    response = client.post(f"/api/deals/{deal_id}/move", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def three_in(make, stage):
    org = make.org()
    # Each new deal goes on top, so add them bottom first.
    c3 = make.deal(org["id"], stage=stage)
    c2 = make.deal(org["id"], stage=stage)
    c1 = make.deal(org["id"], stage=stage)
    return c1["id"], c2["id"], c3["id"]


def test_moving_above_a_deal_in_another_column(client, make):
    p1, p2, p3 = three_in(make, "proposal")
    (q1,) = [make.deal(stage="qualified")["id"]]
    move(client, q1, "proposal", before=p2)
    assert column_ids(client, "proposal") == [p1, q1, p2, p3]
    assert column_ids(client, "qualified") == []


def test_moving_to_the_top_of_a_column(client, make):
    p1, p2, p3 = three_in(make, "proposal")
    q1 = make.deal(stage="qualified")["id"]
    move(client, q1, "proposal", before=p1)
    assert column_ids(client, "proposal") == [q1, p1, p2, p3]


def test_moving_to_the_bottom_of_a_column(client, make):
    p1, p2, p3 = three_in(make, "proposal")
    q1 = make.deal(stage="qualified")["id"]
    move(client, q1, "proposal")
    assert column_ids(client, "proposal") == [p1, p2, p3, q1]


def test_moving_to_an_empty_column(client, make):
    q1 = make.deal(stage="qualified")["id"]
    move(client, q1, "negotiation")
    assert column_ids(client, "negotiation") == [q1]


def test_moving_within_its_own_column(client, make):
    p1, p2, p3 = three_in(make, "proposal")
    move(client, p3, "proposal", before=p1)
    assert column_ids(client, "proposal") == [p3, p1, p2]
    move(client, p3, "proposal")
    assert column_ids(client, "proposal") == [p1, p2, p3]
    move(client, p1, "proposal", before=p3)
    assert column_ids(client, "proposal") == [p2, p1, p3]


def test_a_move_changes_only_the_moved_rows_position(client, make, engine):
    p1, p2, p3 = three_in(make, "proposal")
    q1 = make.deal(stage="qualified")["id"]
    with engine.connect() as conn:
        before = dict(conn.execute(select(deals.c.id, deals.c.position)).all())
    move(client, q1, "proposal", before=p2)
    with engine.connect() as conn:
        after = dict(conn.execute(select(deals.c.id, deals.c.position)).all())
    changed = {deal_id for deal_id in before if before[deal_id] != after[deal_id]}
    assert changed == {q1}


def test_a_hundred_moves_into_the_same_gap_keep_the_order(client, make):
    p1, p2, p3 = three_in(make, "proposal")
    expected = [p1, p2, p3]
    # Each new card goes just above the card that was last put in, halving the same gap every time.
    target = p2
    for _ in range(100):
        card = make.deal(stage="qualified")["id"]
        move(client, card, "proposal", before=target)
        expected.insert(expected.index(target), card)
        target = card
    assert column_ids(client, "proposal") == expected


def test_reordering_in_the_same_column_writes_no_entry_and_keeps_probability(client, make, engine):
    p1, p2, _ = three_in(make, "proposal")
    client.patch(f"/api/deals/{p2}", json={"probability": 65})
    moved = move(client, p2, "proposal", before=p1)
    assert moved["probability"] == 65
    with engine.connect() as conn:
        entries = conn.execute(select(activities).where(activities.c.type == "stage_change")).all()
    assert entries == []


def test_before_deal_id_from_another_column_gets_a_422(client, make):
    p1, _, _ = three_in(make, "proposal")
    q1 = make.deal(stage="qualified")["id"]
    response = client.post(f"/api/deals/{q1}/move", json={"stage": "negotiation", "before_deal_id": p1})
    assert response.status_code == 422
    assert "before_deal_id" in response.json()["errors"]


def test_before_deal_id_that_doesnt_exist_gets_a_422(client, make):
    q1 = make.deal(stage="qualified")["id"]
    response = client.post(f"/api/deals/{q1}/move", json={"stage": "proposal", "before_deal_id": 999})
    assert response.status_code == 422


def test_moving_an_unknown_deal_gets_a_404(client):
    response = client.post("/api/deals/999/move", json={"stage": "proposal"})
    assert response.status_code == 404
    assert response.json() == {"error": "Deal not found"}
