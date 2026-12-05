"""Delete previews (the counts in spec 3.8) and the deletes. The foreign keys cascade."""

from sqlalchemy import Connection, delete, func, select

from backend.errors import NotFound
from backend.tables import activities, contacts, deals, organizations


def _count(conn: Connection, table, *conditions) -> int:
    return conn.scalar(select(func.count()).select_from(table).where(*conditions)) or 0


def _name(conn: Connection, table, record_id: int, what: str) -> str:
    name = conn.scalar(select(table.c.name).where(table.c.id == record_id))
    if name is None:
        raise NotFound(what)
    return name


def organization_preview(conn: Connection, organization_id: int) -> dict:
    name = _name(conn, organizations, organization_id, "Organization")
    their_contacts = select(contacts.c.id).where(contacts.c.organization_id == organization_id)
    their_deals = select(deals.c.id).where(deals.c.organization_id == organization_id)
    return {
        "name": name,
        "contacts": _count(conn, contacts, contacts.c.organization_id == organization_id),
        "deals": _count(conn, deals, deals.c.organization_id == organization_id),
        # Each activity is on one contact or one deal, so these two never overlap.
        "activities": _count(conn, activities, activities.c.contact_id.in_(their_contacts))
        + _count(conn, activities, activities.c.deal_id.in_(their_deals)),
    }


def contact_preview(conn: Connection, contact_id: int) -> dict:
    return {
        "name": _name(conn, contacts, contact_id, "Contact"),
        "activities": _count(conn, activities, activities.c.contact_id == contact_id),
        "deals": _count(conn, deals, deals.c.contact_id == contact_id),
    }


def deal_preview(conn: Connection, deal_id: int) -> dict:
    return {
        "name": _name(conn, deals, deal_id, "Deal"),
        "activities": _count(conn, activities, activities.c.deal_id == deal_id),
    }


def delete_organization(conn: Connection, organization_id: int) -> None:
    _name(conn, organizations, organization_id, "Organization")
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))


def delete_contact(conn: Connection, contact_id: int) -> None:
    _name(conn, contacts, contact_id, "Contact")
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def delete_deal(conn: Connection, deal_id: int) -> None:
    _name(conn, deals, deal_id, "Deal")
    conn.execute(delete(deals).where(deals.c.id == deal_id))
