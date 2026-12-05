"""Shared route dependencies."""

from typing import Annotated

from fastapi import Depends
from sqlalchemy import Connection

from backend.db import get_conn
from backend.listing import ListParams, list_params

# scope="function" commits before the answer is sent, so the next request always sees the change.
Conn = Annotated[Connection, Depends(get_conn, scope="function")]
Params = Annotated[ListParams, Depends(list_params)]
