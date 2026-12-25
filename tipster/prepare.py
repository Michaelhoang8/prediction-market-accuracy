"""Pull what the tipsters need out of the collected markets: python tipster/prepare.py

One row a market, oldest first: when it closed, how long it ran, what Up cost a minute before the end, how far
Bitcoin had moved by then (hundredths of a percent), Bitcoin's price, and whether it finished Up.
"""

import csv
import json
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).parent
rows = []
with open(HERE.parent / "research/data/btc-validation-rows.csv", newline="") as handle:
    for r in csv.DictReader(handle):
        if r["checkpoint_seconds"] == "60":
            end = datetime.fromisoformat(r["end_time"])
            rows.append([int(end.timestamp()) // 60, int(r["interval_minutes"]), float(r["p_up"]),
                         round(float(r["btc_distance_bps"] or 0), 2), round(float(r["btc_checkpoint_price"]), 1), int(r["y"])])
rows.sort()
(HERE / "markets.json").write_text(json.dumps(rows, separators=(",", ":")) + "\n")
print(len(rows), "markets")
