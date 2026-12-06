from datetime import datetime, timedelta

from backend import clock
from backend.tests.conftest import NOON, days


def dashboard(client) -> dict:
    response = client.get("/api/dashboard")
    assert response.status_code == 200, response.text
    return response.json()


def at(moment: datetime, action):
    """Does something with the clock at another moment, then puts it back to noon today."""
    clock.fix(moment)
    try:
        return action()
    finally:
        clock.fix(NOON)


def test_revenue_and_deals_won_this_month_and_last_month(client, make):
    make.deal(stage="won", value=10_000, close_date=days(-4))  # December 1
    make.deal(stage="won", value=5_000)  # today
    make.deal(stage="won", value=7_000, close_date=days(-5))  # November 30
    make.deal(stage="won", value=1_000, close_date=days(-40))  # October
    make.deal(stage="lost", value=50_000)
    make.deal(stage="negotiation", value=80_000)
    body = dashboard(client)
    assert body["today"] == "2026-12-05"
    assert body["revenue_won"] == {"this_month": 15_000, "last_month": 7_000}
    assert body["deals_won"] == {"this_month": 2, "last_month": 1}


def test_in_january_last_month_is_december_of_the_year_before(client, make):
    clock.fix(datetime(2027, 1, 15, 12, 0).astimezone())
    make.deal(stage="won", value=4_000, close_date="2027-01-03")
    make.deal(stage="won", value=6_000, close_date="2026-12-20")
    make.deal(stage="won", value=9_000, close_date="2026-01-20")  # a year ago, outside the 12 months
    body = dashboard(client)
    assert body["revenue_won"] == {"this_month": 4_000, "last_month": 6_000}
    assert body["deals_won"] == {"this_month": 1, "last_month": 1}
    assert [m["month"] for m in body["months"]][0] == "2026-02"
    assert [m["month"] for m in body["months"]][-1] == "2027-01"


def test_open_pipeline_late_count_and_expected_revenue_rounded_once(client, make):
    make.deal(stage="new", value=10_000, close_date=days(5))  # 1,000 expected
    make.deal(stage="proposal", value=5_005, close_date=days(-1))  # late; 2,502.5 expected
    make.deal(stage="negotiation", value=20_001, close_date=days(0))  # due today, not late; 15,000.75 expected
    make.deal(stage="won", value=99_000)
    make.deal(stage="lost", value=99_000)
    body = dashboard(client)
    assert body["open_pipeline"] == {"value": 35_006, "count": 3, "late": 1}
    # 18,503.25 summed first; rounding each deal first would give 18,504.
    assert body["expected_revenue"] == 18_503


def test_revenue_won_and_won_and_lost_counts_by_month(client, make):
    make.deal(stage="won", value=1_000, close_date="2026-01-01")
    make.deal(stage="won", value=2_000, close_date="2025-12-31")  # before the 12 months
    make.deal(stage="won", value=3_000, close_date="2026-06-10")
    make.deal(stage="won", value=3_000, close_date="2026-06-30")
    make.deal(stage="lost", value=8_000, close_date="2026-06-15")
    make.deal(stage="lost", value=8_000)  # today
    months = dashboard(client)["months"]
    assert [m["month"] for m in months] == [f"2026-{n:02d}" for n in range(1, 13)]
    by_month = {m["month"]: (m["revenue_won"], m["won"], m["lost"]) for m in months}
    assert by_month["2026-01"] == (1_000, 1, 0)
    assert by_month["2026-06"] == (6_000, 2, 1)
    assert by_month["2026-12"] == (0, 0, 1)
    assert by_month["2026-03"] == (0, 0, 0)


def test_pipeline_by_stage(client, make):
    make.deal(stage="new", value=10_000)
    make.deal(stage="proposal", value=5_005)
    make.deal(stage="proposal", value=1_000, probability=20)
    make.deal(stage="negotiation", value=20_001)
    make.deal(stage="won", value=40_000)
    assert dashboard(client)["pipeline_by_stage"] == [
        {"stage": "new", "value": 10_000, "count": 1, "expected_revenue": 1_000},
        {"stage": "qualified", "value": 0, "count": 0, "expected_revenue": 0},
        # 2,502.5 + 200, rounded once.
        {"stage": "proposal", "value": 6_005, "count": 2, "expected_revenue": 2_703},
        {"stage": "negotiation", "value": 20_001, "count": 1, "expected_revenue": 15_001},
    ]


def test_funnel_rows_by_furthest_stage_won_by_stage_now_and_only_deals_added_in_the_12_months(client, make):
    make.deal(stage="new", value=100)
    make.deal(stage="proposal", value=200)
    won = make.deal(stage="new", value=400)
    assert client.patch(f"/api/deals/{won['id']}", json={"stage": "won"}).status_code == 200
    reopened = make.deal(stage="new", value=800)
    assert client.patch(f"/api/deals/{reopened['id']}", json={"stage": "won"}).status_code == 200
    assert client.patch(f"/api/deals/{reopened['id']}", json={"stage": "negotiation"}).status_code == 200
    make.deal(stage="lost", value=1_600)  # added as Lost: furthest stage New
    # Today is December 5, 2026, so the last 12 months start on December 5, 2025. Added late on
    # December 4, 2025, the day before, and just after midnight on December 5, 2025, the first day.
    at(datetime(2025, 12, 4, 23, 0).astimezone(), lambda: make.deal(stage="won", value=3_200))
    at(datetime(2025, 12, 5, 0, 30).astimezone(), lambda: make.deal(stage="qualified", value=6_400))

    funnel = dashboard(client)["funnel"]
    rows = {row["stage"]: (row["count"], row["value"], row["share_of_previous"]) for row in funnel["rows"]}
    assert [row["stage"] for row in funnel["rows"]] == ["new", "qualified", "proposal", "negotiation", "won"]
    assert rows["new"] == (6, 9_500, None)
    assert rows["qualified"] == (4, 7_800, 82)  # 7,800 of 9,500
    assert rows["proposal"] == (3, 1_400, 18)  # 1,400 of 7,800 is 17.9%
    assert rows["negotiation"] == (2, 1_200, 86)  # 1,200 of 1,400 is 85.7%
    assert rows["won"] == (1, 400, 33)  # the reopened deal reached Won but isn't won now
    assert (funnel["value_added"], funnel["value_won"], funnel["won_share"]) == (9_500, 400, 4)


def test_funnel_window_on_february_29_starts_on_february_28_the_year_before(client, make):
    at(datetime(2027, 2, 27, 23, 0).astimezone(), lambda: make.deal(value=100))
    at(datetime(2027, 2, 28, 0, 30).astimezone(), lambda: make.deal(value=200))
    funnel = at(datetime(2028, 2, 29, 12, 0).astimezone(), lambda: dashboard(client)["funnel"])
    assert (funnel["rows"][0]["count"], funnel["rows"][0]["value"]) == (1, 200)


def test_funnel_shares_are_empty_with_nothing_added(client):
    funnel = dashboard(client)["funnel"]
    assert [row["count"] for row in funnel["rows"]] == [0, 0, 0, 0, 0]
    assert [row["share_of_previous"] for row in funnel["rows"]] == [None, None, None, None, None]
    assert funnel["won_share"] is None


def test_follow_ups_overdue_first_then_by_date_leaving_out_later_and_done(client, make):
    contact = make.contact(name="Ana Ruiz")
    deal = make.deal(name="Analytics add-on")
    for when, text in [(-1, "Yesterday"), (0, "Today"), (7, "In a week"), (8, "In eight days"), (-10, "Long ago")]:
        make.activity(contact_id=contact["id"], description=text, follow_up_date=days(when))
    make.activity(deal_id=deal["id"], description="On the deal", follow_up_date=days(3))
    make.activity(contact_id=contact["id"], description="Done already", follow_up_date=days(-3), done=True)
    make.activity(contact_id=contact["id"], description="No follow-up")

    follow_ups = dashboard(client)["follow_ups"]
    assert [(f["description"], f["due_in"]) for f in follow_ups["overdue"]] == [("Long ago", -10), ("Yesterday", -1)]
    assert [(f["description"], f["due_in"]) for f in follow_ups["due_soon"]] == [
        ("Today", 0),
        ("On the deal", 3),
        ("In a week", 7),
    ]
    assert follow_ups["overdue"][0]["contact_name"] == "Ana Ruiz"
    on_deal = follow_ups["due_soon"][1]
    assert (on_deal["deal_id"], on_deal["deal_name"]) == (deal["id"], "Analytics add-on")


def test_recent_activity_is_the_10_newest_with_stage_changes_and_without_future_ones(client, make):
    contact = make.contact(name="Grace Holloway")
    for hours in range(1, 12):
        make.activity(
            contact_id=contact["id"],
            description=f"{hours} hours ago",
            occurred_at=(NOON - timedelta(hours=hours)).isoformat(),
        )
    make.activity(contact_id=contact["id"], description="Planned call", occurred_at=(NOON + timedelta(days=1)).isoformat())
    deal = make.deal(name="Renewal 2027")
    assert client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"}).status_code == 200

    recent = dashboard(client)["recent"]
    assert len(recent) == 10
    assert (recent[0]["type"], recent[0]["deal_name"]) == ("stage_change", "Renewal 2027")
    assert (recent[0]["from_stage"], recent[0]["to_stage"]) == ("new", "qualified")
    assert [r["description"] for r in recent[1:]] == [f"{hours} hours ago" for hours in range(1, 10)]
    assert all(r["contact_name"] == "Grace Holloway" for r in recent[1:])


def test_winning_a_deal_and_adding_a_follow_up_show_straight_away(client, make):
    deal = make.deal(name="Milk line", stage="negotiation", value=9_000)
    before = dashboard(client)
    assert client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).status_code == 200
    make.activity(deal_id=deal["id"], description="Send the contract", follow_up_date=days(1))
    after = dashboard(client)
    assert after["revenue_won"]["this_month"] == before["revenue_won"]["this_month"] + 9_000
    assert after["deals_won"]["this_month"] == before["deals_won"]["this_month"] + 1
    assert after["open_pipeline"]["count"] == before["open_pipeline"]["count"] - 1
    assert [f["description"] for f in after["follow_ups"]["due_soon"]] == ["Send the contract"]
    assert {r["type"] for r in after["recent"][:2]} == {"stage_change", "note"}
