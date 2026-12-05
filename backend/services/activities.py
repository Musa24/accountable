"""Activities: add, change, delete. Stage-change entries are written by the app only."""

from sqlalchemy import Connection, delete, insert, select, update

from backend.errors import FieldErrors, NotFound, Refused
from backend.schemas import aware
from backend.tables import activities, contacts, deals

a = activities

KIND_NAMES = {"note": "note", "call": "call", "email": "email", "stage_change": "stage change"}


def select_with_names():
    return (
        select(a, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name"))
        .select_from(a.outerjoin(contacts, contacts.c.id == a.c.contact_id).outerjoin(deals, deals.c.id == a.c.deal_id))
    )


def get_activity(conn: Connection, activity_id: int) -> dict:
    row = conn.execute(select_with_names().where(a.c.id == activity_id)).mappings().first()
    if row is None:
        raise NotFound("Activity")
    return dict(row)


def create_activity(conn: Connection, data: dict) -> dict:
    if data["type"] == "stage_change":
        raise Refused("Stage changes are written by the app when a deal moves, so they can't be added by hand")
    contact_id, deal_id = data.get("contact_id"), data.get("deal_id")
    if (contact_id is None) == (deal_id is None):
        raise FieldErrors({"record": "Log it on one contact or one deal"})
    if contact_id is not None and conn.scalar(select(contacts.c.id).where(contacts.c.id == contact_id)) is None:
        raise FieldErrors({"contact_id": "That contact doesn't exist"})
    if deal_id is not None and conn.scalar(select(deals.c.id).where(deals.c.id == deal_id)) is None:
        raise FieldErrors({"deal_id": "That deal doesn't exist"})
    if data.get("done") and data.get("follow_up_date") is None:
        raise FieldErrors({"done": "Set a follow-up date before marking it done"})
    new_id = conn.execute(
        insert(a).values(
            type=data["type"],
            contact_id=contact_id,
            deal_id=deal_id,
            description=data["description"],
            occurred_at=aware(data["occurred_at"]),
            follow_up_date=data.get("follow_up_date"),
            done=bool(data.get("done")),
        )
    ).inserted_primary_key[0]
    return get_activity(conn, new_id)


def _editable(conn: Connection, activity_id: int, action: str):
    row = conn.execute(select(a).where(a.c.id == activity_id)).first()
    if row is None:
        raise NotFound("Activity")
    if row.type == "stage_change":
        raise Refused(f"Stage changes are part of the deal's history, so they can't be {action}")
    return row


def update_activity(conn: Connection, activity_id: int, fields: dict) -> dict:
    current = _editable(conn, activity_id, "changed")
    for key in ("contact_id", "deal_id"):
        if key in fields and fields[key] != getattr(current, key):
            raise Refused("An activity can't be moved to another record")
    if fields.get("type") == "stage_change":
        raise Refused("Only the app writes stage changes")

    values = {key: fields[key] for key in ("type", "description", "follow_up_date", "done") if key in fields}
    if "occurred_at" in fields:
        values["occurred_at"] = aware(fields["occurred_at"])
    follow_up = values["follow_up_date"] if "follow_up_date" in values else current.follow_up_date
    if follow_up is None:
        if values.get("done"):
            raise FieldErrors({"done": "Set a follow-up date before marking it done"})
        # Clearing the follow-up date clears Done.
        values["done"] = False
    if values:
        conn.execute(update(a).where(a.c.id == activity_id).values(**values))
    return get_activity(conn, activity_id)


def delete_activity(conn: Connection, activity_id: int) -> None:
    _editable(conn, activity_id, "deleted")
    conn.execute(delete(a).where(a.c.id == activity_id))
