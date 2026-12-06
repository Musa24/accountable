"""The dashboard (spec 4.3): figures, charts, the funnel, follow-ups and recent activity.

The charts cover the last twelve calendar months, this month included, by close date. The funnel
covers deals added in the last 12 months, from this date a year ago, by created_at (plan 3.2).
"""

from datetime import date, datetime, time, timedelta
from itertools import pairwise
from typing import TypedDict

from sqlalchemy import Connection, case, func, select

from backend import clock, stages
from backend.services.activities import select_with_names
from backend.tables import activities, deals

d = deals
a = activities

MONTHS = 12
DUE_SOON_DAYS = 7
RECENT = 10


def _add_months(first_of_month: date, n: int) -> date:
    years, month = divmod(first_of_month.month - 1 + n, 12)
    return date(first_of_month.year + years, month + 1, 1)


def _a_year_before(day: date) -> date:
    """The same date a year earlier; February 29 becomes February 28."""
    try:
        return day.replace(year=day.year - 1)
    except ValueError:
        return day.replace(year=day.year - 1, day=28)


def _expected(weighted: int) -> int:
    """Value times probability, summed, then divided by 100 and rounded to the dollar once (plan 3.2)."""
    return (weighted + 50) // 100


def share(part: int, whole: int) -> int | None:
    """A whole percent, rounded half up, or None when there's nothing to share."""
    if whole == 0:
        return None
    return (200 * part + whole) // (2 * whole)


class FunnelRow(TypedDict):
    stage: str
    count: int
    value: int
    share_of_previous: int | None


def _months(conn: Connection, first: date, end: date) -> list[dict]:
    month = func.strftime("%Y-%m", d.c.close_date).label("month")
    rows = conn.execute(
        select(month, d.c.stage, func.count().label("count"), func.sum(d.c.value).label("value"))
        .where(d.c.stage.in_(stages.CLOSED), d.c.close_date >= first, d.c.close_date < end)
        .group_by(month, d.c.stage)
    ).all()
    found = {(row.month, row.stage): row for row in rows}
    result = []
    for i in range(MONTHS):
        key = _add_months(first, i).strftime("%Y-%m")
        won = found.get((key, "won"))
        lost = found.get((key, "lost"))
        result.append(
            {
                "month": key,
                "revenue_won": won.value if won else 0,
                "won": won.count if won else 0,
                "lost": lost.count if lost else 0,
            }
        )
    return result


def _open_stages(conn: Connection, today: date) -> list[dict]:
    rows = conn.execute(
        select(
            d.c.stage,
            func.count().label("count"),
            func.sum(d.c.value).label("value"),
            func.sum(d.c.value * d.c.probability).label("weighted"),
            func.sum(case((d.c.close_date < today, 1), else_=0)).label("late"),
        )
        .where(d.c.stage.in_(stages.OPEN))
        .group_by(d.c.stage)
    ).all()
    found = {row.stage: row for row in rows}
    return [
        {
            "stage": key,
            "count": found[key].count if key in found else 0,
            "value": found[key].value if key in found else 0,
            "weighted": found[key].weighted if key in found else 0,
            "late": found[key].late if key in found else 0,
        }
        for key in stages.OPEN
    ]


def _funnel(conn: Connection, since: datetime) -> dict:
    """New to Negotiation count deals whose furthest stage is at least that one; Won counts deals won now."""
    added = d.c.created_at >= since
    by_furthest = {
        row.furthest_stage: row
        for row in conn.execute(
            select(d.c.furthest_stage, func.count().label("count"), func.sum(d.c.value).label("value"))
            .where(added)
            .group_by(d.c.furthest_stage)
        )
    }
    won = conn.execute(
        select(func.count().label("count"), func.coalesce(func.sum(d.c.value), 0).label("value")).where(
            added, d.c.stage == "won"
        )
    ).one()

    rows: list[FunnelRow] = []
    for i, key in enumerate(stages.FURTHEST_ORDER[:-1]):
        reached = [by_furthest[k] for k in stages.FURTHEST_ORDER[i:] if k in by_furthest]
        count, value = sum(r.count for r in reached), sum(r.value for r in reached)
        rows.append({"stage": key, "count": count, "value": value, "share_of_previous": None})
    rows.append({"stage": "won", "count": won.count, "value": won.value, "share_of_previous": None})
    for previous, row in pairwise(rows):
        row["share_of_previous"] = share(row["value"], previous["value"])

    value_added = rows[0]["value"]
    return {
        "rows": rows,
        "value_added": value_added,
        "value_won": won.value,
        "won_share": share(won.value, value_added),
    }


def _follow_ups(conn: Connection, today: date) -> dict:
    """Not done, with a follow-up date before today (overdue) or within the next 7 days (due soon)."""
    rows = conn.execute(
        select_with_names()
        .where(
            a.c.follow_up_date.is_not(None),
            a.c.done.is_(False),
            a.c.follow_up_date <= today + timedelta(days=DUE_SOON_DAYS),
        )
        .order_by(a.c.follow_up_date, a.c.id)
    ).mappings()
    result: dict[str, list[dict]] = {"overdue": [], "due_soon": []}
    for row in rows:
        due_in = (row["follow_up_date"] - today).days
        result["overdue" if due_in < 0 else "due_soon"].append({**row, "due_in": due_in})
    return result


def _recent(conn: Connection) -> list[dict]:
    """The newest timeline entries across every record, leaving out ones planned for later."""
    rows = conn.execute(
        select_with_names()
        .where(a.c.occurred_at <= clock.now())
        .order_by(a.c.occurred_at.desc(), a.c.id.desc())
        .limit(RECENT)
    ).mappings()
    return [dict(row) for row in rows]


def dashboard(conn: Connection) -> dict:
    today = clock.today()
    this_month = today.replace(day=1)
    first = _add_months(this_month, -(MONTHS - 1))
    end = _add_months(this_month, 1)
    # From midnight on this date a year ago, on this computer.
    since = datetime.combine(_a_year_before(today), time.min).astimezone()

    months = _months(conn, first, end)
    open_stages = _open_stages(conn, today)
    return {
        "today": today.isoformat(),
        "revenue_won": {"this_month": months[-1]["revenue_won"], "last_month": months[-2]["revenue_won"]},
        "deals_won": {"this_month": months[-1]["won"], "last_month": months[-2]["won"]},
        "open_pipeline": {
            "value": sum(s["value"] for s in open_stages),
            "count": sum(s["count"] for s in open_stages),
            "late": sum(s["late"] for s in open_stages),
        },
        "expected_revenue": _expected(sum(s["weighted"] for s in open_stages)),
        "months": months,
        "pipeline_by_stage": [
            {
                "stage": s["stage"],
                "value": s["value"],
                "count": s["count"],
                "expected_revenue": _expected(s["weighted"]),
            }
            for s in open_stages
        ],
        "funnel": _funnel(conn, since),
        "follow_ups": _follow_ups(conn, today),
        "recent": _recent(conn),
    }
