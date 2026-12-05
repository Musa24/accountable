"""Organizations: list, read with totals, add, change, industries in use."""

from sqlalchemy import Connection, func, insert, select, update

from backend import stages
from backend.errors import NotFound
from backend.listing import ListParams, run_list
from backend.tables import contacts, deals, organizations

o = organizations

contact_count = (
    select(func.count()).where(contacts.c.organization_id == o.c.id).correlate(o).scalar_subquery()
)
open_deal_count = (
    select(func.count())
    .where(deals.c.organization_id == o.c.id, deals.c.stage.in_(stages.OPEN))
    .correlate(o)
    .scalar_subquery()
)
open_pipeline = (
    select(func.coalesce(func.sum(deals.c.value), 0))
    .where(deals.c.organization_id == o.c.id, deals.c.stage.in_(stages.OPEN))
    .correlate(o)
    .scalar_subquery()
)

SORT_COLUMNS = {
    "name": o.c.name,
    "industry": o.c.industry,
    "website": o.c.website,
    "contact_count": contact_count,
    "open_deal_count": open_deal_count,
    "open_pipeline": open_pipeline,
}


def list_organizations(conn: Connection, params: ListParams) -> dict:
    stmt = select(
        o.c.id,
        o.c.name,
        o.c.website,
        o.c.industry,
        contact_count.label("contact_count"),
        open_deal_count.label("open_deal_count"),
        open_pipeline.label("open_pipeline"),
    )
    return run_list(
        conn,
        select_stmt=stmt,
        count_from=o,
        conditions=[],
        search_columns=[o.c.name, o.c.industry, o.c.website],
        sort_columns=SORT_COLUMNS,
        default_sort="name",
        tiebreak=o.c.id,
        params=params,
    )


def get_organization(conn: Connection, organization_id: int) -> dict:
    row = conn.execute(
        select(o, contact_count.label("contact_count"), open_deal_count.label("open_deal_count")).where(
            o.c.id == organization_id
        )
    ).mappings().first()
    if row is None:
        raise NotFound("Organization")
    totals = conn.execute(
        select(
            func.coalesce(func.sum(deals.c.value).filter(deals.c.stage.in_(stages.OPEN)), 0).label("open_pipeline"),
            func.coalesce(
                func.sum(deals.c.value * deals.c.probability).filter(deals.c.stage.in_(stages.OPEN)), 0
            ).label("weighted"),
            func.coalesce(func.sum(deals.c.value).filter(deals.c.stage == "won"), 0).label("won_to_date"),
        ).where(deals.c.organization_id == organization_id)
    ).one()
    return {
        **row,
        "open_pipeline": totals.open_pipeline,
        "expected_revenue": (totals.weighted + 50) // 100,
        "won_to_date": totals.won_to_date,
    }


def exists(conn: Connection, organization_id: int) -> bool:
    return conn.scalar(select(o.c.id).where(o.c.id == organization_id)) is not None


def name_of(conn: Connection, organization_id: int) -> str:
    name = conn.scalar(select(o.c.name).where(o.c.id == organization_id))
    if name is None:
        raise NotFound("Organization")
    return name


def create_organization(conn: Connection, data: dict) -> dict:
    new_id = conn.execute(insert(o).values(**data)).inserted_primary_key[0]
    return get_organization(conn, new_id)


def update_organization(conn: Connection, organization_id: int, fields: dict) -> dict:
    if not exists(conn, organization_id):
        raise NotFound("Organization")
    if fields:
        conn.execute(update(o).where(o.c.id == organization_id).values(**fields))
    return get_organization(conn, organization_id)


def industries(conn: Connection) -> list[str]:
    """Industries in use: distinct, sorted, without blanks."""
    rows = conn.execute(
        select(o.c.industry)
        .where(o.c.industry.is_not(None), func.trim(o.c.industry) != "")
        .group_by(o.c.industry)
        .order_by(o.c.industry)
    )
    return [row.industry for row in rows]
