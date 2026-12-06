"""Shared route dependencies."""

from typing import Annotated

from fastapi import Depends, Path, Query
from sqlalchemy import Connection

from backend.db import get_conn
from backend.listing import ListParams, list_params
from backend.tables import SQLITE_MAX_INT

# scope="function" commits before the answer is sent, so the next request always sees the change.
Conn = Annotated[Connection, Depends(get_conn, scope="function")]
Params = Annotated[ListParams, Depends(list_params)]

# The id in an address, such as /api/deals/12. One that can't belong to a record gets a 404 (errors.py).
RecordId = Annotated[int, Path(ge=1, le=SQLITE_MAX_INT)]
# A list filter such as ?organization_id=12.
FilterId = Annotated[int | None, Query(ge=1, le=SQLITE_MAX_INT)]
