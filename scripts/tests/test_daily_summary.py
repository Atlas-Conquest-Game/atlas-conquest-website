"""Daily Discord summary: finished US Eastern days only, catching up on skipped runs."""

from datetime import date, datetime, timezone

import daily_summary as ds


def utc(*args):
    return datetime(*args, tzinfo=timezone.utc)


def test_late_evening_run_reports_the_finished_eastern_day_not_today():
    # 01:08 UTC Dec 15 is 20:08 Eastern Dec 14: Dec 14 is not over yet.
    assert ds.days_to_report(date(2026, 12, 12), utc(2026, 12, 15, 1, 8)) == [date(2026, 12, 13)]


def test_skipped_runs_are_caught_up_in_order():
    assert ds.days_to_report(date(2026, 12, 12), utc(2026, 12, 16, 2, 5)) == [date(2026, 12, 13), date(2026, 12, 14)]


def test_nothing_new_when_the_last_finished_day_was_posted():
    assert ds.days_to_report(date(2026, 12, 15), utc(2026, 12, 17, 2, 0)) == []


def test_catch_up_is_capped():
    days = ds.days_to_report(date(2026, 1, 1), utc(2026, 12, 17, 12, 0))
    assert len(days) == ds.MAX_CATCH_UP_DAYS and days[-1] == date(2026, 12, 16)


def test_games_are_bucketed_by_their_eastern_date():
    games = [{"datetime": "2026-12-14T23:42:01"}, {"datetime": "2026-12-15T00:16:28"}, {"datetime": None}]
    by_day = ds.games_by_day(games)
    assert len(by_day[date(2026, 12, 14)]) == 1 and len(by_day[date(2026, 12, 15)]) == 1
