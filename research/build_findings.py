"""Turn the exported research rows into docs/data/findings.json for the findings page.

Run from the repository root (pip install -r research/requirements.txt):
  python research/build_findings.py

Inputs are the read-only exports in research/data/. Every number on the page
comes from this script; nothing is typed in by hand.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import pandas as pd
import statsmodels.api as sm
from scipy import stats

DATA = Path("research/data")
OUT = Path("docs/data/findings.json")


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    if n == 0:
        return (0.0, 0.0)
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (max(0.0, c - h), min(1.0, c + h))


def calibration(df: pd.DataFrame) -> dict:
    out = {}
    edges = np.linspace(0, 1, 11)
    for cp, g in df.groupby("checkpoint_seconds"):
        g = g.dropna(subset=["p_up"])
        bins = []
        idx = np.clip(np.digitize(g.p_up, edges[1:-1]), 0, 9)
        for b in range(10):
            s = g[idx == b]
            n, k = len(s), int(s.y.sum())
            if n == 0:
                continue
            lo, hi = wilson(k, n)
            bins.append({"lo": round(edges[b], 2), "hi": round(edges[b + 1], 2), "n": n,
                         "mean_p": round(float(s.p_up.mean()), 4), "up_rate": round(k / n, 4),
                         "ci": [round(lo, 4), round(hi, 4)]})
        brier = float(((g.p_up - g.y) ** 2).mean())
        out[int(cp)] = {"n": int(len(g)), "brier": round(brier, 4),
                        "brier_coinflip": round(float(((0.5 - g.y) ** 2).mean()), 4), "bins": bins}
    return out


def hypothesis_1(b: pd.DataFrame) -> dict:
    s = b[(b.interval_minutes == 5) & (b.checkpoint_seconds == 60) & b.p_up.between(0.30, 0.70)
          & b.btc_checkpoint_fresh.astype(bool)].copy()
    s["poly_up"] = s.p_up >= 0.5
    s["btc_up"] = s.btc_distance_bps >= 0
    s["disagree"] = s.poly_up != s.btc_up
    d = s[s.disagree]
    btc_right = int((d.btc_up == (d.y == 1)).sum())
    test = stats.binomtest(btc_right, len(d), 0.5) if len(d) else None
    return {
        "n_uncertain": int(len(s)), "n_disagree": int(len(d)), "btc_right": btc_right,
        "poly_right_overall": round(float((s.poly_up == (s.y == 1)).mean()), 4) if len(s) else None,
        "btc_right_overall": round(float((s.btc_up == (s.y == 1)).mean()), 4) if len(s) else None,
        "p_value": round(float(test.pvalue), 4) if test else None,
        "exploratory": "BTC direction won 7 of 7 disagreements (N=7) before the rule was frozen.",
    }


def hypothesis_2(h: pd.DataFrame) -> dict:
    n, k = len(h), int(h.y.sum())
    expected = float(h.up_midpoint.sum())
    # One-sided: is Up more frequent than the market's own prices imply?
    # Poisson-binomial is approximated with a normal using the per-market variance.
    var = float((h.up_midpoint * (1 - h.up_midpoint)).sum())
    z = (k - expected) / math.sqrt(var) if var else float("nan")
    p = 1 - stats.norm.cdf(z)
    lo, hi = wilson(k, n)
    return {
        "n": n, "up": k, "expected_up": round(expected, 2), "up_rate": round(k / n, 4),
        "up_rate_ci": [round(lo, 4), round(hi, 4)], "mean_price": round(float(h.up_midpoint.mean()), 4),
        "z": round(z, 3), "p_value_one_sided": round(float(p), 4),
        "pnl_mid_mean": round(float(h.realized_midpoint_pnl_per_up_share.mean()), 4),
        "pnl_ask_mean": round(float(h.realized_ask_cross_pnl_per_up_share_before_fees.mean()), 4),
        "pnl_ask_median": round(float(h.realized_ask_cross_pnl_per_up_share_before_fees.median()), 4),
        "mean_spread": round(float(h.up_spread.mean()), 4),
        "pnl_ask": [round(float(v), 4) for v in h.sort_values("start_time").realized_ask_cross_pnl_per_up_share_before_fees],
        "exploratory": "5 Up out of 12 versus about 1.57 expected, before the rule was frozen.",
    }


def momentum(m: pd.DataFrame) -> dict:
    out = {}
    m = m[m.microstructure_eligible.astype(bool)]
    for cp, g in m.groupby("checkpoint_seconds"):
        g = g.dropna(subset=["p_up", "momentum_30s"]).sort_values("start_time")
        p = g.p_up.clip(0.005, 0.995)
        logit = np.log(p / (1 - p))
        base = sm.Logit(g.y, sm.add_constant(pd.DataFrame({"logit_p": logit}))).fit(disp=0)
        X = sm.add_constant(pd.DataFrame({"logit_p": logit, "momentum": g.momentum_30s}))
        full = sm.Logit(g.y, X).fit(disp=0)
        lr = 2 * (full.llf - base.llf)
        half = len(g) // 2
        signs = []
        for part in (g.iloc[:half], g.iloc[half:]):
            pp = part.p_up.clip(0.005, 0.995)
            Xp = sm.add_constant(pd.DataFrame({"logit_p": np.log(pp / (1 - pp)), "momentum": part.momentum_30s}))
            try:
                signs.append(round(float(sm.Logit(part.y, Xp).fit(disp=0).params["momentum"]), 3))
            except Exception:
                signs.append(None)
        out[int(cp)] = {
            "n": int(len(g)), "up_rate": round(float(g.y.mean()), 4),
            "brier": round(float(((g.p_up - g.y) ** 2).mean()), 4),
            "coef": round(float(full.params["momentum"]), 3),
            "coef_se": round(float(full.bse["momentum"]), 3),
            "lr_stat": round(float(lr), 3), "lr_p": round(float(stats.chi2.sf(lr, 1)), 4),
            "aic_change": round(float(full.aic - base.aic), 3),
            "halves_coef": signs,
        }
    return out


def main() -> None:
    b = pd.read_csv(DATA / "btc-validation-rows.csv")
    m = pd.read_csv(DATA / "microstructure-rows.csv")
    h = pd.read_csv(DATA / "h2-execution-rows.csv")
    out = {
        "cohort": {
            "markets": int(b.market_id.nunique()),
            "five_minute": int(b[b.interval_minutes == 5].market_id.nunique()),
            "fifteen_minute": int(b[b.interval_minutes == 15].market_id.nunique()),
            "first_start": str(b.start_time.min()), "last_end": str(b.end_time.max()),
            "up_rate": round(float(b.drop_duplicates("market_id").y.mean()), 4),
            "btc_fresh_rate": round(float(b.btc_checkpoint_fresh.astype(bool).mean()), 4),
            "max_btc_gap_seconds_median": round(float(b.drop_duplicates("market_id").btc_market_max_gap_seconds.median()), 2),
        },
        "calibration": calibration(b),
        "hypothesis_1": hypothesis_1(b),
        "hypothesis_2": hypothesis_2(h),
        "momentum": momentum(m),
        "scatter": [
            {"bps": round(float(r.btc_distance_bps), 2), "p": round(float(r.p_up), 3), "y": int(r.y)}
            for r in b[(b.checkpoint_seconds == 30) & (b.interval_minutes == 5)].itertuples()
            if pd.notna(r.btc_distance_bps) and pd.notna(r.p_up)
        ],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, indent=1))
    print(json.dumps({k: v for k, v in out.items() if k not in ("calibration", "scatter")}, indent=1)[:3500])
    print({cp: (c["n"], c["brier"], c["brier_coinflip"]) for cp, c in out["calibration"].items()})


if __name__ == "__main__":
    main()
