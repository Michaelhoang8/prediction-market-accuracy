# Does the crowd know?

Every five minutes, a new bet opens on whether Bitcoin will finish higher or lower than it started. I watched 466 of them to see if the people betting were any good at it. They were. Then I tried to beat them.

![Ten horses in racing colours. In the first race they all finish far ahead. In the second, with your money on them, most of them run backwards](docs/media/tipster.webp)

**[Meet the luckiest tipster](https://michaelhoang8.github.io/prediction-market-accuracy/tipster.html)**, or [see how the crowd did](https://michaelhoang8.github.io/prediction-market-accuracy/). You can also download [`docs/tipster.html`](docs/tipster.html) and open it on its own.

## The luckiest tipster

Take 2,804 tipsters, each with a silly rule for when to bet. Let them all try the same 233 real bets and pick the ten who did best. Then give those ten your money.

| | First go | With your money |
|---|---|---|
| Best 10 out of 2,804, in the order the bets happened | **$90 up** on every $100 | **$21 down** |
| The same, averaged over 200 different ways of splitting the bets | $102 up | $25 down |

None of them knew anything. When enough people guess, somebody gets lucky, and you only ever hear from that one. The same thing happens when you try lots of adverts, medicines or settings and keep whichever did best.

## What else I found

- **The crowd's good at this.** When they say something's 70% likely, it happens about 70% of the time, and they get surer as the end gets closer.
- **My first hunch was rubbish.** It had worked 7 times out of 7. I wrote it down, stopped changing it and waited for new bets, and it worked 9 times out of 31.
- **My second hunch sort of held.** It won 38 times when the prices expected 33. Most of those bets lost a little and a few big wins made up for it, so I wouldn't bet on it.
- **They're all watching one thing:** how far Bitcoin is from where it started.

## Run it

You only need this if you want to collect your own. It needs Python 3.12.

```
pip install -r requirements.txt
python -m collector.main             # watches the bets and Bitcoin's price until you press Ctrl+C
streamlit run dashboard/app.py       # in another window, to look through what it's collected
```

It only watches. It never places a bet.

## Good to know

- This is about 40 hours of bets, on 8 and 9 August 2026. That's plenty for checking the crowd and not much for checking a hunch. The second one was meant to wait for 300 bets and got to 167.
- Tipsters pay the asking price, about half a cent over the middle. Fees aren't counted.
- When the bets are split at random, luck in the first half comes out of what's left for the second, so the fall looks a bit bigger than it should. The first row of the table doesn't have that problem.
- Both hunches were written down before I tested them. They're in [`research/protocols`](research/protocols).
- Nothing here is advice about money.

<details>
<summary><b>How the collecting works</b></summary>

`collector/` finds the bets through Polymarket's Gamma API, then listens to Polymarket's prices and Binance's Bitcoin trades over WebSockets and writes all of it to DuckDB. Gaps stay empty rather than being filled in. On Windows the collector keeps the database to itself, so the dashboard reads a copy that's made each time a new bet starts.

### Database

DuckDB is stored at `data/research.duckdb` and is created automatically. Tables are:

- `markets`: discovery metadata, explicit Up/Down token mapping, status, and resolution
- `bitcoin_events`: Binance trades and best bid/ask observations
- `polymarket_top_of_book`: compact top-of-book seeds, changes, and once-per-second state confirmations
- `polymarket_quotes`: preserved legacy raw quote history (new collection does not append to it)
- `polymarket_trades`: Polymarket trade messages
- `collector_status`: last-message times, reconnects, totals, malformed messages, duplicates, and last errors

Raw observations are append-only apart from exact duplicate IDs, which are ignored and counted. Missing values remain null. All timestamps are stored as UTC `TIMESTAMPTZ` values.

The compact representation is an additive migration: collector startup creates the new table and a compatibility view named `polymarket_quote_points`. Existing `polymarket_quotes` rows are never rewritten or deleted. The view retains legacy observations before each token's first compact state, then uses compact observations; markets with no compact data continue to use all preserved legacy rows.

### Checkpoint behavior

Each checkpoint selects the latest valid state confirmation at or before the checkpoint. It never looks forward and never interpolates. A Polymarket state confirmation more than five seconds old at the checkpoint is considered insufficiently close and returns null. Midpoints require both bid and ask. `last_changed_at` remains available separately from `state_as_of`, so an unchanged but recently confirmed quote is fresh without losing when its price actually changed.

### Test

```text
pytest -q
```

### Audit one completed market

The audit is read-only. It independently traces metadata, raw event windows, BTC open/close, official public Polymarket resolution metadata, token mapping, checkpoints, and dashboard values:

```text
python -m collector.audit_market --latest
```

Or select an exact market:

```text
python -m collector.audit_market --market-id MARKET_ID
```

Checkpoint quotes older than five seconds are reported as stale and returned as null.

### Evaluate a collector cohort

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

</details>

## Checking it

- `pytest -q` runs 76 tests. One of them works out the winning tipster again from the raw prices.
- `node --test tipster/*.test.mjs` checks the race, including that nobody's picked using anything from the second half.
- `python scripts/browser_check.py` clicks through both pages.

To make the pages again: `python research/build_findings.py`, `python tipster/prepare.py`, then `node tipster/build.mjs`.

## Licences

Prices are from Polymarket's and Binance's public feeds. The lettering is Ultra (Apache License 2.0) and Instrument Sans (SIL Open Font License).
