"""Search, sorting and paging for every list, done by the database."""

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from typing import Any

from fastapi import Query
from sqlalchemy import Connection, FromClause, Select, String, func, or_, select
from sqlalchemy.sql.elements import ColumnElement

from backend.errors import FieldErrors
from backend.tables import SQLITE_MAX_INT

PAGE_SIZES = (25, 50, 100)


@dataclass(frozen=True)
class ListParams:
    q: str | None
    sort: str | None
    order: str
    page: int
    page_size: int


def list_params(
    q: str | None = None,
    sort: str | None = None,
    order: str = "asc",
    page: int = Query(1, ge=1),
    page_size: int = 25,
) -> ListParams:
    if order not in ("asc", "desc"):
        raise FieldErrors({"order": "Order is asc or desc"})
    if page_size not in PAGE_SIZES:
        raise FieldErrors({"page_size": "Show 25, 50 or 100 rows a page"})
    q = q.strip() if q else None
    return ListParams(q=q or None, sort=sort or None, order=order, page=page, page_size=page_size)


def search_condition(columns: Sequence[ColumnElement], q: str | None) -> ColumnElement | None:
    """Any listed column contains the search, ignoring case. % and _ are taken literally.

    Both sides go through casefold (db.py), because SQLite's own lower() only changes A to Z,
    so "örebro" wouldn't find "Örebro".
    """
    if not q:
        return None
    folded = q.casefold()
    return or_(*[func.casefold(column, type_=String).contains(folded, autoescape=True) for column in columns])


def run_list(
    conn: Connection,
    *,
    select_stmt: Select,
    count_from: FromClause,
    conditions: Sequence[ColumnElement],
    search_columns: Sequence[ColumnElement],
    sort_columns: Mapping[str, ColumnElement],
    default_sort: str,
    tiebreak: ColumnElement,
    params: ListParams,
    to_item: Callable[[Mapping[str, Any]], dict] = dict,
) -> dict:
    sort = params.sort or default_sort
    if sort not in sort_columns:
        raise FieldErrors({"sort": f"Can't sort by '{sort}'"})

    where = list(conditions)
    searched = search_condition(search_columns, params.q)
    if searched is not None:
        where.append(searched)

    total = conn.scalar(select(func.count()).select_from(count_from).where(*where)) or 0

    column = sort_columns[sort]
    if params.order == "desc":
        ordering = [column.desc().nulls_last(), tiebreak.desc()]
    else:
        ordering = [column.asc().nulls_last(), tiebreak.asc()]
    stmt = (
        select_stmt.where(*where)
        .order_by(*ordering)
        .limit(params.page_size)
        # A page far past the end finds nothing, as any page past the end does, without overflowing SQLite.
        .offset(min((params.page - 1) * params.page_size, SQLITE_MAX_INT))
    )
    items = [to_item(row) for row in conn.execute(stmt).mappings()]
    return {"items": items, "total": total, "page": params.page, "page_size": params.page_size}
