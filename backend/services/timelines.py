"""Deal and contact timelines (spec 3.5), newest first."""

from sqlalchemy import Connection, func, or_, select

from backend.errors import NotFound
from backend.services.activities import select_with_names
from backend.tables import SQLITE_MAX_INT, activities, contacts, deals

a = activities
DEFAULT_LIMIT = 30


def _page(conn: Connection, condition, offset: int, limit: int) -> dict:
    total = conn.scalar(select(func.count()).select_from(a).where(condition)) or 0
    rows = conn.execute(
        select_with_names()
        .where(condition)
        .order_by(a.c.occurred_at.desc(), a.c.id.desc())
        .offset(min(offset, SQLITE_MAX_INT))
        .limit(limit)
    ).mappings()
    return {"items": [dict(row) for row in rows], "total": total, "offset": offset, "limit": limit}


def deal_timeline(conn: Connection, deal_id: int, offset: int = 0, limit: int = DEFAULT_LIMIT) -> dict:
    if conn.scalar(select(deals.c.id).where(deals.c.id == deal_id)) is None:
        raise NotFound("Deal")
    return _page(conn, a.c.deal_id == deal_id, offset, limit)


def contact_timeline(conn: Connection, contact_id: int, offset: int = 0, limit: int = DEFAULT_LIMIT) -> dict:
    """Their own activities, and those of deals where they're the main contact now."""
    if conn.scalar(select(contacts.c.id).where(contacts.c.id == contact_id)) is None:
        raise NotFound("Contact")
    their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    return _page(conn, or_(a.c.contact_id == contact_id, a.c.deal_id.in_(their_deals)), offset, limit)
