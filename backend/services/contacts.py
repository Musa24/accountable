"""Contacts: list with the status filter and counts, read, add, change."""

from sqlalchemy import Connection, case, func, insert, select, update

from backend.errors import FieldErrors, NotFound
from backend.listing import ListParams, run_list, search_condition
from backend.services import organizations as organization_service
from backend.tables import contacts, deals, organizations

c = contacts
o = organizations

STATUSES = ["lead", "qualified", "customer"]
STATUS_ORDER = case({"lead": 0, "qualified": 1, "customer": 2}, value=c.c.status)

SORT_COLUMNS = {
    "name": c.c.name,
    "organization": o.c.name,
    "job_title": c.c.job_title,
    "email": c.c.email,
    "phone": c.c.phone,
    "status": STATUS_ORDER,
}
SEARCH_COLUMNS = [c.c.name, c.c.email, c.c.phone, c.c.job_title, o.c.name]
FROM = c.outerjoin(o, o.c.id == c.c.organization_id)


def _select():
    return select(c, o.c.name.label("organization_name")).select_from(FROM)


def list_contacts(
    conn: Connection, params: ListParams, status: str | None = None, organization_id: int | None = None
) -> dict:
    if status is not None and status not in STATUSES:
        raise FieldErrors({"status": "Choose lead, qualified or customer"})
    scope = [] if organization_id is None else [c.c.organization_id == organization_id]
    conditions = scope + ([] if status is None else [c.c.status == status])
    result = run_list(
        conn,
        select_stmt=_select(),
        count_from=FROM,
        conditions=conditions,
        search_columns=SEARCH_COLUMNS,
        sort_columns=SORT_COLUMNS,
        default_sort="name",
        tiebreak=c.c.id,
        params=params,
    )
    # Counts follow the search (and the organization), but not the status filter,
    # so each one says how many rows that filter would show.
    where = list(scope)
    searched = search_condition(SEARCH_COLUMNS, params.q)
    if searched is not None:
        where.append(searched)
    rows = conn.execute(select(c.c.status, func.count()).select_from(FROM).where(*where).group_by(c.c.status))
    counts = {key: 0 for key in STATUSES}
    for row_status, count in rows:
        counts[row_status] = count
    result["counts"] = {"all": sum(counts.values()), **counts}
    return result


def get_contact(conn: Connection, contact_id: int) -> dict:
    deal_count = select(func.count()).where(deals.c.contact_id == c.c.id).correlate(c).scalar_subquery()
    row = (
        conn.execute(_select().add_columns(deal_count.label("deal_count")).where(c.c.id == contact_id))
        .mappings()
        .first()
    )
    if row is None:
        raise NotFound("Contact")
    return dict(row)


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is not None and not organization_service.exists(conn, organization_id):
        raise FieldErrors({"organization_id": "That organization doesn't exist"})


def create_contact(conn: Connection, data: dict) -> dict:
    _check_organization(conn, data.get("organization_id"))
    new_id = conn.execute(insert(c).values(**data).returning(c.c.id)).scalar_one()
    return get_contact(conn, new_id)


def update_contact(conn: Connection, contact_id: int, fields: dict) -> dict:
    current = conn.execute(select(c).where(c.c.id == contact_id)).first()
    if current is None:
        raise NotFound("Contact")
    cleared: list[dict] = []
    if "organization_id" in fields and fields["organization_id"] != current.organization_id:
        _check_organization(conn, fields["organization_id"])
        # A main contact must be at the deal's organization (spec 3.7), so they stop
        # being the main contact on deals with their old organization.
        if current.organization_id is not None:
            affected = (
                conn.execute(
                    select(deals.c.id, deals.c.name)
                    .where(deals.c.contact_id == contact_id, deals.c.organization_id == current.organization_id)
                    .order_by(deals.c.name, deals.c.id)
                )
                .mappings()
                .all()
            )
            cleared = [dict(row) for row in affected]
            if cleared:
                conn.execute(
                    update(deals).where(deals.c.id.in_([row["id"] for row in cleared])).values(contact_id=None)
                )
    if fields:
        conn.execute(update(c).where(c.c.id == contact_id).values(**fields))
    return {**get_contact(conn, contact_id), "cleared_deals": cleared}


def organization_of(conn: Connection, contact_id: int) -> tuple[bool, int | None]:
    """Whether the contact exists, and their organization."""
    row = conn.execute(select(c.c.organization_id).where(c.c.id == contact_id)).first()
    return (row is not None, row.organization_id if row else None)
