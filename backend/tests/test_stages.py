from datetime import date

import pytest

from backend import stages

TODAY = date(2026, 12, 5)


@pytest.mark.parametrize(
    ("key", "probability"),
    [("new", 10), ("qualified", 25), ("proposal", 50), ("negotiation", 75), ("won", 100), ("lost", 0)],
)
def test_usual_probability(key, probability):
    assert stages.usual_probability(key) == probability


def test_furthest_moves_forward_only():
    assert stages.furthest("qualified", "proposal") == "proposal"
    assert stages.furthest("proposal", "qualified") == "proposal"
    assert stages.furthest("negotiation", "won") == "won"
    for key in ["new", "qualified", "proposal", "negotiation"]:
        assert stages.furthest("won", key) == "won"


def test_lost_never_raises_the_furthest_stage():
    for key in ["new", "qualified", "proposal", "negotiation", "won"]:
        assert stages.furthest(key, "lost") == key


def test_late_is_open_with_a_close_date_before_today():
    assert stages.is_late("proposal", date(2026, 12, 4), TODAY)
    assert not stages.is_late("proposal", TODAY, TODAY)
    assert not stages.is_late("proposal", date(2026, 12, 6), TODAY)


def test_closed_deals_are_never_late():
    assert not stages.is_late("won", date(2026, 1, 1), TODAY)
    assert not stages.is_late("lost", date(2026, 1, 1), TODAY)


def test_days_late():
    assert stages.days_late("new", date(2026, 12, 4), TODAY) == 1
    assert stages.days_late("new", date(2026, 11, 23), TODAY) == 12
    assert stages.days_late("new", TODAY, TODAY) == 0
    assert stages.days_late("won", date(2026, 11, 23), TODAY) == 0


def test_days_late_across_a_year_end():
    assert stages.days_late("new", date(2025, 12, 31), date(2026, 1, 1)) == 1


def test_expected_revenue_rounds_halves_up_and_closed_deals_have_none():
    assert stages.expected_revenue("proposal", 12_345, 50) == 6173  # 6172.5
    assert stages.expected_revenue("new", 10_001, 10) == 1000  # 1000.1
    assert stages.expected_revenue("won", 10_000, 100) is None
