"""Where the database lives: ACCOUNTABLE_DB, or data/accountable.db, from the repo root."""

from pathlib import Path

import pytest

from backend import config

REPO_ROOT = Path(__file__).resolve().parents[2]


@pytest.mark.parametrize("setting", [None, ""])
def test_without_a_setting_the_database_is_in_the_data_folder(monkeypatch, setting):
    if setting is None:
        monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)
    else:
        monkeypatch.setenv("ACCOUNTABLE_DB", setting)
    assert config.db_path() == REPO_ROOT / "data" / "accountable.db"


def test_a_relative_path_is_taken_from_the_repo_root_not_the_current_folder(monkeypatch, tmp_path):
    monkeypatch.setenv("ACCOUNTABLE_DB", "data/e2e.db")
    monkeypatch.chdir(tmp_path)
    assert config.db_path() == REPO_ROOT / "data" / "e2e.db"


def test_an_absolute_path_is_used_as_it_is(monkeypatch, tmp_path):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "mine.db"))
    assert config.db_path() == tmp_path / "mine.db"
