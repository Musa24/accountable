"""The pipeline board (spec 4.7)."""

from datetime import timedelta

from sqlalchemy import Connection, or_, select

from backend import clock, stages
from backend.services.deals import to_item
from backend.tables import deals, organizations

d = deals
o = organizations
CLOSED_DAYS = 90


def board(conn: Connection) -> dict:
    """Six columns in order. Open columns show every deal; Won and Lost show the last 90 days."""
    cutoff = clock.today() - timedelta(days=CLOSED_DAYS)
    rows = conn.execute(
        select(
            d.c.id,
            d.c.name,
            d.c.organization_id,
            o.c.name.label("organization_name"),
            d.c.stage,
            d.c.value,
            d.c.probability,
            d.c.close_date,
            d.c.position,
        )
        .select_from(d.join(o, o.c.id == d.c.organization_id))
        .where(or_(d.c.stage.in_(stages.OPEN), d.c.close_date >= cutoff))
        .order_by(d.c.position, d.c.id)
    ).mappings()
    cards: dict[str, list[dict]] = {key: [] for key in stages.KEYS}
    for row in rows:
        cards[row["stage"]].append(to_item(row))

    columns = []
    for stage in stages.STAGES:
        column_cards = cards[stage.key]
        weighted = sum(card["value"] * card["probability"] for card in column_cards)
        columns.append(
            {
                "stage": stage.key,
                "label": stage.label,
                "open": stage.open,
                "count": len(column_cards),
                "value": sum(card["value"] for card in column_cards),
                "expected_revenue": (weighted + 50) // 100 if stage.open else None,
                "cards": column_cards,
            }
        )
    open_columns = [column for column in columns if column["open"]]
    open_weighted = sum(card["value"] * card["probability"] for key in stages.OPEN for card in cards[key])
    return {
        "columns": columns,
        "totals": {
            "count": sum(column["count"] for column in open_columns),
            "value": sum(column["value"] for column in open_columns),
            "expected_revenue": (open_weighted + 50) // 100,
        },
        "closed_days": CLOSED_DAYS,
    }
