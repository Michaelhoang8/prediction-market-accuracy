# Prediction Market Accuracy

**Is the crowd right in the last minute?** Polymarket runs a new "will Bitcoin finish up or down?" market every 5 and 15 minutes. This project is a read-only collector that watched 466 of them tick by tick, alongside Binance's live Bitcoin price, then measured how well the market's price predicted the result, and tested three hunches the honest way: rules frozen first, then checked on fresh markets.

**[See the findings](https://michaelhoang8.github.io/prediction-market-accuracy/)**

![Calibration chart tightening from 60 seconds to 1 second before close](docs/media/calibration.gif)

## What it found

- **The market is well calibrated.** Sixty seconds before close its Brier score is 0.072, against 0.250 for a coin flip, and it falls to almost zero in the final second.
- **A 7-for-7 hunch fell apart.** Early data said "when the market is unsure, trust Bitcoin's direction". On 31 new markets where the two disagreed, Bitcoin's direction was right only 9 times.
- **A second hunch held up weakly.** With Bitcoin just below its opening price 30 seconds out, Up happened 38 times against 32.9 the prices implied (one-sided p = 0.033). On paper that is +2.5¢ a share before fees, but the typical market lost money and a few wins carry the total.
- **Recent price movement adds nothing** beyond the current price (likelihood-ratio p = 0.80 and 0.43).

![Two frozen hypotheses tested on new markets](docs/media/hypotheses.png)

![Up price versus Bitcoin distance from its opening price](docs/media/btc-vs-price.png)

## How it works

- `collector/` discovers markets through Polymarket's Gamma API and streams Binance trades and quotes plus Polymarket order books over WebSockets into DuckDB. Everything is stored in UTC and append-only; gaps stay empty instead of being filled in.
- A quote older than five seconds at a checkpoint counts as missing. `collector/audit_market.py` retraces any single market from raw events to its final result.
- `dashboard/` is a Streamlit app for browsing completed markets.
- `research/` holds the frozen protocols, the read-only exports, audit output, and `build_findings.py`, which turns the exports into the findings page (`docs/`).

## Honest scope

- About 36 hours of collection (8 to 9 August 2026). That is enough to test calibration, but small for the hypotheses; the second one reached 167 of its 300-market target.
- The momentum check reused markets already used for exploring, so it is a development check, not fresh validation.
- Paper results ignore fees, slippage and order size. The collector never places orders, and none of this is financial advice.



## Install

Python 3.12 is recommended.

```text
python -m venv .venv
```

Windows:

```text
.venv\Scripts\activate
```

Mac/Linux:

```text
source .venv/bin/activate
```

Then install dependencies:

```text
pip install -r requirements.txt
```

## Run collector

```text
python -m collector.main
```

The collector continuously discovers active Bitcoin markets with explicit `Up` and `Down` outcomes, records the nearest-ending active market, and switches automatically as discovery changes. Stop it with Ctrl+C.

## Run dashboard

In a second terminal (with the same virtual environment active):

```text
streamlit run dashboard/app.py
```

The collector and dashboard should normally run in separate terminals. The dashboard contains completed-market history, a selectable market view, static charts, checkpoint values, distributions, descriptive checkpoint statistics, and calibration bins.

On Windows, the collector owns the live DuckDB file. It publishes Parquet files under `data/dashboard_snapshot` when it starts recording each new market, and Streamlit loads that snapshot into memory. Refresh the browser after a market transition to see newly completed data.

## Database

DuckDB is stored at `data/research.duckdb` and is created automatically. Tables are:

- `markets`: discovery metadata, explicit Up/Down token mapping, status, and resolution
- `bitcoin_events`: Binance trades and best bid/ask observations
- `polymarket_top_of_book`: compact top-of-book seeds, changes, and once-per-second state confirmations
- `polymarket_quotes`: preserved legacy raw quote history (new collection does not append to it)
- `polymarket_trades`: Polymarket trade messages
- `collector_status`: last-message times, reconnects, totals, malformed messages, duplicates, and last errors

Raw observations are append-only apart from exact duplicate IDs, which are ignored and counted. Missing values remain null. All timestamps are stored as UTC `TIMESTAMPTZ` values.

The compact representation is an additive migration: collector startup creates the new table and a compatibility view named `polymarket_quote_points`. Existing `polymarket_quotes` rows are never rewritten or deleted. The view retains legacy observations before each token's first compact state, then uses compact observations; markets with no compact data continue to use all preserved legacy rows.

## Checkpoint behavior

Each checkpoint selects the latest valid state confirmation at or before the checkpoint. It never looks forward and never interpolates. A Polymarket state confirmation more than five seconds old at the checkpoint is considered insufficiently close and returns null. Midpoints require both bid and ask. `last_changed_at` remains available separately from `state_as_of`, so an unchanged but recently confirmed quote is fresh without losing when its price actually changed.

## Test

```text
pytest -q
```

## Audit one completed market

The audit is read-only. It independently traces metadata, raw event windows, BTC open/close, official public Polymarket resolution metadata, token mapping, checkpoints, and dashboard values:

```text
python -m collector.audit_market --latest
```

Or select an exact market:

```text
python -m collector.audit_market --market-id MARKET_ID
```

Checkpoint quotes older than five seconds are reported as stale and returned as null.

## Evaluate a collector cohort

The cohort-quality command reads DuckDB without changing it, reports aligned 5m/15m interval coverage and separate Polymarket/BTC eligibility, and can optionally export its per-market rows:

```text
python -m collector.cohort_quality --since 2026-08-06T12:02:10.894Z
python -m collector.cohort_quality --since 2026-08-06T12:02:10.894Z --csv cohort-quality.csv
```

Ended markets whose official outcome was not captured during live discovery can be checked and backfilled from exact Gamma metadata. Preview first; the update changes only market resolution status and leaves every observation table untouched:

```text
python -m collector.backfill_resolutions --since 2026-08-06T12:02:10.894Z --dry-run
python -m collector.backfill_resolutions --since 2026-08-06T12:02:10.894Z
```

Run the descriptive, Polymarket-only calibration report for eligible markets and optionally export the exact market/checkpoint inputs:

```text
python -m collector.calibration --since 2026-08-06T12:02:10.894Z
python -m collector.calibration --since 2026-08-06T12:02:10.894Z --csv calibration-rows.csv
```

## Data sources and limitations

- Binance public Spot WebSocket: `BTCUSDT` aggregate trades and book ticker
- Polymarket Gamma API: market discovery and resolution metadata
- Polymarket public CLOB market WebSocket: book, price, best-bid/ask, and last-trade events

The dashboard only shows markets collected through completion; it does not backfill old raw tick data. Polymarket bid/ask sizes are available on book snapshots, but not consistently on every best-bid/ask message. Binance `bookTicker` does not include an exchange event timestamp, so its local UTC receipt time is used. Polymarket trade size is stored when the feed supplies it. Dashboard data refreshes from the collector snapshot at market transitions rather than tick by tick.
