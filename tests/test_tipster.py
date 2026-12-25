"""Work out the winning tipster again from the raw collected rows, without any of the page's code."""

import csv
import re
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def markets():
    with open(ROOT / "research/data/btc-validation-rows.csv", newline="") as handle:
        rows = [r for r in csv.DictReader(handle) if r["checkpoint_seconds"] == "60"]
    for r in rows:
        r["end"], r["start"] = (datetime.fromisoformat(r[k]) for k in ("end_time", "start_time"))
    return sorted(rows, key=lambda r: (r["end"], int(r["interval_minutes"])))


def made(rows, everything):
    """Bets on Up when it's the afternoon, the last five-minute market went down and Down's the favourite."""
    finished = {r["end"]: int(r["y"]) for r in everything if r["interval_minutes"] == "5"}
    paid = back = 0.0
    for r in rows:
        if 12 <= r["end"].hour < 18 and finished.get(r["start"]) == 0 and float(r["p_up"]) < 0.5:
            paid += float(r["p_up"]) + 0.005
            back += int(r["y"])
    return 100 * (back - paid) / paid


def test_the_best_tipster_really_did_go_from_142_up_to_41_down():
    rows = markets()
    assert len(rows) == 466 and timedelta(0) < rows[-1]["end"] - rows[0]["end"] < timedelta(hours=41)
    assert round(made(rows[:233], rows)) == 142
    assert round(made(rows[233:], rows)) == -41


def test_every_file_the_findings_page_asks_for_is_there():
    page = (ROOT / "docs/index.html").read_text(encoding="utf-8")
    for name in re.findall(r'url\((fonts/[^)]+)\)|href="([a-z]+\.html)"', page):
        assert (ROOT / "docs" / (name[0] or name[1])).exists()
