"""Daily summaries of finished US Eastern days for the Discord notification.

Game times are US Eastern (pipeline.cleaning), so a day is an Eastern day and is only
reported once it has ended. GitHub runs the schedule hours late or skips it, so every
finished day since the last one posted is reported, and the last posted day is kept in
STATE_PATH (committed by the workflow after the post).
"""

import json
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

SCRIPT_DIR = Path(__file__).resolve().parent
DATA_DIR = SCRIPT_DIR.parent / "site" / "data"
STATE_PATH = SCRIPT_DIR / "daily_summary_state.json"
OUTPUT_PATH = SCRIPT_DIR / "daily_summary.json"
EASTERN = ZoneInfo("America/New_York")
MAX_CATCH_UP_DAYS = 7


def last_finished_day(now=None):
    now = now or datetime.now(EASTERN)
    return now.astimezone(EASTERN).date() - timedelta(days=1)


def days_to_report(last_posted, now=None):
    end = last_finished_day(now)
    first = max(last_posted + timedelta(days=1), end - timedelta(days=MAX_CATCH_UP_DAYS - 1))
    return [first + timedelta(days=i) for i in range((end - first).days + 1)]


def games_by_day(games):
    by_day = defaultdict(list)
    for game in games:
        try:
            day = datetime.fromisoformat(game["datetime"]).date()
        except (KeyError, TypeError, ValueError):
            continue
        by_day[day].append(game)
    return by_day


def build_summary(day, games):
    if not games:
        return {"date": day.isoformat(), "total_games": 0}

    players = set()
    commander_picks = Counter()
    commander_wins = Counter()
    durations = []
    for game in games:
        if game.get("duration_minutes"):
            durations.append(game["duration_minutes"])
        for p in game.get("players", []):
            players.add(p["name"])
            cmd = p.get("commander", "")
            if cmd:
                commander_picks[cmd] += 1
                if p.get("winner"):
                    commander_wins[cmd] += 1

    top_commanders = [
        {"name": cmd, "picks": picks, "winrate": round(commander_wins.get(cmd, 0) / picks * 100)}
        for cmd, picks in commander_picks.most_common(3)
    ]
    return {
        "date": day.isoformat(),
        "total_games": len(games),
        "unique_players": len(players),
        "avg_duration_min": round(sum(durations) / len(durations), 1) if durations else None,
        "top_commanders": top_commanders,
    }


def format_discord_message(summary):
    if summary["total_games"] == 0:
        return f"**Daily Update** ({summary['date']})\nNo games recorded. Data refreshed."

    lines = [
        f"**Daily Update** — {summary['date']}",
        "",
        f"**{summary['total_games']}** games played by **{summary['unique_players']}** unique players",
    ]
    if summary.get("avg_duration_min"):
        lines.append(f"Avg game length: **{summary['avg_duration_min']} min**")
    if summary.get("top_commanders"):
        lines += ["", "**Top Commanders**"]
        for i, cmd in enumerate(summary["top_commanders"], 1):
            lines.append(f"{i}. {cmd['name']} — {cmd['picks']} picks ({cmd['winrate']}% WR)")
    return "\n".join(lines)


def load_games():
    raw_path = DATA_DIR / "raw_games.json"
    if not raw_path.exists():
        return []
    with open(raw_path) as f:
        return json.load(f)


def main():
    state = json.loads(STATE_PATH.read_text())
    days = days_to_report(date.fromisoformat(state["last_posted"]))
    by_day = games_by_day(load_games())
    messages = [format_discord_message(build_summary(day, by_day.get(day, []))) for day in days]

    OUTPUT_PATH.write_text(json.dumps(messages))
    if days:
        STATE_PATH.write_text(json.dumps({"last_posted": days[-1].isoformat()}, indent=2) + "\n")
    print("\n\n".join(messages) if messages else "No finished day to report yet.")


if __name__ == "__main__":
    main()
