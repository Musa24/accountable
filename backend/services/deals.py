"""Deals: list, read, add, change and move.

Every route that sets or changes a stage takes its values from arriving_at, so the rules
in spec 3.1 to 3.4 hold the same way for adding a deal, the form, the menu and the board.
Changing a stage goes through apply_stage_change, which also writes the stage-change entry.
"""

from datetime import date, timedelta

from sqlalchemy import Connection, Row, and_, case, func, insert, or_, select, update

from backend import clock, stages
from backend.errors import FieldErrors, NotFound
from backend.listing import ListParams, run_list
from backend.services import contacts as contact_service
from backend.services import organizations as organization_service
from backend.tables import activities, contacts, deals, organizations

d = deals
o = organizations
c = contacts

STEP = 1024.0  # The gap between cards after a renumber.
MIN_GAP = 1e-6  # Below this, the column is renumbered before a card goes in.
NEW_DEAL_DAYS = 30

STAGE_ORDER = case({key: i for i, key in enumerate(stages.KEYS)}, value=d.c.stage)
EXPECTED = case((d.c.stage.in_(stages.OPEN), d.c.value * d.c.probability), else_=None)

SORT_COLUMNS = {
    "name": d.c.name,
    "organization": o.c.name,
    "contact": c.c.name,
    "stage": STAGE_ORDER,
    "value": d.c.value,
    "probability": d.c.probability,
    "expected_revenue": EXPECTED,
    "close_date": d.c.close_date,
}
SEARCH_COLUMNS = [d.c.name, o.c.name, c.c.name]
FROM = d.join(o, o.c.id == d.c.organization_id).outerjoin(c, c.c.id == d.c.contact_id)
STAGE_FILTERS = set(stages.KEYS) | {"open", "late"}


def _select():
    return select(
        d,
        o.c.name.label("organization_name"),
        c.c.name.label("contact_name"),
    ).select_from(FROM)


def to_item(row) -> dict:
    """A deal as the API gives it, with its expected revenue and whether it's late."""
    today = clock.today()
    item = dict(row)
    item["expected_revenue"] = stages.expected_revenue(row["stage"], row["value"], row["probability"])
    item["late"] = stages.is_late(row["stage"], row["close_date"], today)
    item["days_late"] = stages.days_late(row["stage"], row["close_date"], today)
    return item


def list_deals(
    conn: Connection,
    params: ListParams,
    stage: str | None = None,
    organization_id: int | None = None,
    contact_id: int | None = None,
) -> dict:
    conditions = []
    if stage is not None:
        if stage not in STAGE_FILTERS:
            raise FieldErrors({"stage": "Choose a stage, open or late"})
        if stage == "open":
            conditions.append(d.c.stage.in_(stages.OPEN))
        elif stage == "late":
            conditions.append(and_(d.c.stage.in_(stages.OPEN), d.c.close_date < clock.today()))
        else:
            conditions.append(d.c.stage == stage)
    if organization_id is not None:
        conditions.append(d.c.organization_id == organization_id)
    if contact_id is not None:
        conditions.append(d.c.contact_id == contact_id)
    return run_list(
        conn,
        select_stmt=_select(),
        count_from=FROM,
        conditions=conditions,
        search_columns=SEARCH_COLUMNS,
        sort_columns=SORT_COLUMNS,
        default_sort="name",
        tiebreak=d.c.id,
        params=params,
        to_item=to_item,
    )


def get_deal(conn: Connection, deal_id: int) -> dict:
    row = conn.execute(_select().where(d.c.id == deal_id)).mappings().first()
    if row is None:
        raise NotFound("Deal")
    return to_item(row)


def _row(conn: Connection, deal_id: int) -> Row:
    row = conn.execute(select(d).where(d.c.id == deal_id)).first()
    if row is None:
        raise NotFound("Deal")
    return row


def _check_links(conn: Connection, organization_id: int, contact_id: int | None) -> None:
    """The organization must exist, and the main contact must be at it (spec 3.7)."""
    if not organization_service.exists(conn, organization_id):
        raise FieldErrors({"organization_id": "That organization doesn't exist"})
    if contact_id is None:
        return
    found, contact_organization = contact_service.organization_of(conn, contact_id)
    if not found:
        raise FieldErrors({"contact_id": "That contact doesn't exist"})
    if contact_organization != organization_id:
        raise FieldErrors({"contact_id": "Choose a main contact at this deal's organization"})


# Positions


def _top_position(conn: Connection, stage: str) -> float:
    first = conn.scalar(select(func.min(d.c.position)).where(d.c.stage == stage))
    return STEP if first is None else first - STEP


def _renumber(conn: Connection, stage: str, leave_out: int) -> None:
    rows = conn.execute(
        select(d.c.id).where(d.c.stage == stage, d.c.id != leave_out).order_by(d.c.position, d.c.id)
    ).all()
    for i, row in enumerate(rows):
        conn.execute(update(d).where(d.c.id == row.id).values(position=(i + 1) * STEP))


def _slot(conn: Connection, stage: str, moving_id: int, before_id: int | None) -> tuple[Row | None, Row | None]:
    """The cards just above and just below where the moving card goes."""
    column = and_(d.c.stage == stage, d.c.id != moving_id)
    if before_id is None:
        above = conn.execute(
            select(d.c.id, d.c.position).where(column).order_by(d.c.position.desc(), d.c.id.desc()).limit(1)
        ).first()
        return above, None
    below = conn.execute(select(d.c.id, d.c.position).where(column, d.c.id == before_id)).first()
    if below is None:
        raise FieldErrors(
            {"before_deal_id": f"That deal isn't in the {stages.label(stage)} column"}
        )
    above = conn.execute(
        select(d.c.id, d.c.position)
        .where(
            column,
            or_(d.c.position < below.position, and_(d.c.position == below.position, d.c.id < below.id)),
        )
        .order_by(d.c.position.desc(), d.c.id.desc())
        .limit(1)
    ).first()
    return above, below


def _position_between(above: Row | None, below: Row | None) -> float | None:
    """Midpoint between the neighbours, or None when the gap is too small."""
    if above is None and below is None:
        return STEP
    if above is None:
        return below.position - STEP
    if below is None:
        return above.position + STEP
    middle = (above.position + below.position) / 2
    if middle - above.position < MIN_GAP or below.position - middle < MIN_GAP:
        return None
    return middle


def _place(conn: Connection, stage: str, moving_id: int, before_id: int | None) -> float:
    position = _position_between(*_slot(conn, stage, moving_id, before_id))
    if position is None:
        _renumber(conn, stage, leave_out=moving_id)
        position = _position_between(*_slot(conn, stage, moving_id, before_id))
    assert position is not None
    return position


# Stage changes


def default_close_date() -> date:
    """A new deal's close date when none is given: 30 days from today (spec 2.3)."""
    return clock.today() + timedelta(days=NEW_DEAL_DAYS)


def arriving_at(
    conn: Connection,
    stage: str,
    *,
    probability: int | None,
    close_date: date | None,
    open_close_date: date,
    furthest_before: str,
    position: float | None = None,
) -> dict:
    """The values a deal takes when it arrives at a stage, by being added or moved (spec 3.1 to 3.4).

    - Probability: Won 100 and Lost 0 always; otherwise the one sent, or the stage's usual one.
    - Close date: the one sent; otherwise today for Won or Lost, and open_close_date for an open stage.
    - Furthest stage: raised from furthest_before if the new stage is further (Lost never raises it).
    - Position: the one given, or the top of the stage's column.
    """
    if not stages.is_open(stage) or probability is None:
        probability = stages.usual_probability(stage)
    if close_date is None:
        close_date = open_close_date if stages.is_open(stage) else clock.today()
    if position is None:
        position = _top_position(conn, stage)
    return {
        "stage": stage,
        "probability": probability,
        "close_date": close_date,
        "furthest_stage": stages.furthest(furthest_before, stage),
        "position": position,
    }


def apply_stage_change(
    conn: Connection,
    deal: Row,
    new_stage: str,
    *,
    probability: int | None = None,
    close_date: date | None = None,
    position: float | None = None,
    other_values: dict | None = None,
) -> None:
    """Move a deal to another stage with every rule in arriving_at, and write a stage-change entry
    from the old stage to the new one. An open stage keeps the deal's close date unless one is sent."""
    old_stage = deal.stage
    values = arriving_at(
        conn,
        new_stage,
        probability=probability,
        close_date=close_date,
        open_close_date=deal.close_date,
        furthest_before=deal.furthest_stage,
        position=position,
    )
    conn.execute(update(d).where(d.c.id == deal.id).values(**(other_values or {}), **values))
    conn.execute(
        insert(activities).values(
            type="stage_change",
            deal_id=deal.id,
            description="",
            occurred_at=clock.now(),
            from_stage=old_stage,
            to_stage=new_stage,
        )
    )


def create_deal(conn: Connection, data: dict) -> dict:
    """Add a deal at the top of its column. Adding isn't a stage change, so it writes no entry."""
    _check_links(conn, data["organization_id"], data.get("contact_id"))
    values = arriving_at(
        conn,
        data.get("stage") or "new",
        probability=data.get("probability"),
        close_date=data.get("close_date"),
        open_close_date=default_close_date(),
        furthest_before="new",
    )
    new_id = conn.execute(
        insert(d).values(
            name=data["name"],
            organization_id=data["organization_id"],
            contact_id=data.get("contact_id"),
            value=data["value"],
            **values,
        )
    ).inserted_primary_key[0]
    return get_deal(conn, new_id)


def update_deal(conn: Connection, deal_id: int, fields: dict) -> dict:
    deal = _row(conn, deal_id)
    organization_id = fields.get("organization_id", deal.organization_id)
    contact_id = fields["contact_id"] if "contact_id" in fields else deal.contact_id
    if "organization_id" in fields or "contact_id" in fields:
        _check_links(conn, organization_id, contact_id)

    values = {key: fields[key] for key in ("name", "organization_id", "contact_id", "value") if key in fields}
    new_stage = fields.get("stage", deal.stage)
    if new_stage != deal.stage:
        apply_stage_change(
            conn,
            deal,
            new_stage,
            probability=fields.get("probability"),
            close_date=fields.get("close_date"),
            other_values=values,
        )
    else:
        if "probability" in fields:
            values["probability"] = (
                fields["probability"] if stages.is_open(deal.stage) else stages.usual_probability(deal.stage)
            )
        if "close_date" in fields:
            values["close_date"] = fields["close_date"]
        if values:
            conn.execute(update(d).where(d.c.id == deal_id).values(**values))
    return get_deal(conn, deal_id)


def move_deal(conn: Connection, deal_id: int, stage: str, before_deal_id: int | None) -> dict:
    """Put the deal just above before_deal_id in that stage's column, or at the bottom."""
    deal = _row(conn, deal_id)
    position = _place(conn, stage, deal_id, before_deal_id)
    if stage != deal.stage:
        apply_stage_change(conn, deal, stage, position=position)
    else:
        conn.execute(update(d).where(d.c.id == deal_id).values(position=position))
    return get_deal(conn, deal_id)
