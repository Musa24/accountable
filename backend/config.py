"""Where the database lives."""

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB = Path("data") / "accountable.db"


def db_path() -> Path:
    """The database file: ACCOUNTABLE_DB if set, otherwise data/accountable.db.

    A relative path is taken from the repo root, never the current folder.
    """
    raw = os.environ.get("ACCOUNTABLE_DB")
    path = Path(raw) if raw else DEFAULT_DB
    if not path.is_absolute():
        path = REPO_ROOT / path
    return path
