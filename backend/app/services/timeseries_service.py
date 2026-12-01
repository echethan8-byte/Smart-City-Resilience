"""Annual trends, change detection and forecasting."""
import numpy as np
import pandas as pd
from scipy import stats

from app.core.config import get_config
from app.services import satellite_service as sat

VARS = ["ndvi", "ndbi", "ndwi", "lst", "suhi"]


def annual(city_id: str, variables: list[str] | None = None) -> list[dict]:
    variables = variables or VARS
    g = sat.get_features(city_id).groupby("year")[variables].agg(["mean", "std"])
    out = []
    for year, row in g.iterrows():
        rec = {"year": int(year)}
        for v in variables:
            rec[v] = round(float(row[(v, "mean")]), 4)
            rec[f"{v}_std"] = round(float(row[(v, "std")]), 4)
        out.append(rec)
    return out


def trend(city_id: str, variable: str) -> dict:
    s = sat.get_features(city_id).groupby("year")[variable].mean()
    x, y = s.index.values.astype(float), s.values
    lr = stats.linregress(x, y)
    tau, p_mk = stats.kendalltau(x, y)
    ts = stats.theilslopes(y, x)
    return {"city": city_id, "variable": variable, "years": [int(x[0]), int(x[-1])],
            "slope_per_year": round(float(lr.slope), 5), "r2": round(float(lr.rvalue ** 2), 4),
            "p_value_ols": round(float(lr.pvalue), 5), "theil_sen_slope": round(float(ts[0]), 5),
            "kendall_tau": round(float(tau), 4), "mann_kendall_p": round(float(p_mk), 5),
            "total_change": round(float(y[-1] - y[0]), 4),
            "direction": "increasing" if lr.slope > 0 else "decreasing",
            "significant_5pct": bool(lr.pvalue < 0.05)}


def change_detection(city_id: str, year_from: int, year_to: int) -> dict:
    if year_from >= year_to:
        raise ValueError("year_from must be earlier than year_to")
    a = sat.year_df(city_id, year_from).set_index("cell_id")
    b = sat.year_df(city_id, year_to).set_index("cell_id")
    common = a.index.intersection(b.index)
    a, b = a.loc[common], b.loc[common]
    dn, dl, ds = b.ndvi - a.ndvi, b.lst - a.lst, b.suhi - a.suhi
    names = {int(k): v for k, v in get_config()["lulc_classes"].items()}
    trans = pd.crosstab(a.lulc, b.lulc)
    transitions = [{"from": names[int(f)], "to": names[int(t)], "cells": int(trans.loc[f, t]),
                    "share_pct": round(float(trans.loc[f, t] / len(common) * 100), 2)}
                   for f in trans.index for t in trans.columns if f != t and trans.loc[f, t] > 0]
    transitions.sort(key=lambda r: -r["cells"])
    return {"city": city_id, "from": year_from, "to": year_to, "cells_compared": int(len(common)),
            "mean_change": {"ndvi": round(float(dn.mean()), 4), "lst": round(float(dl.mean()), 3),
                            "suhi": round(float(ds.mean()), 3)},
            "vegetation_loss_pct": round(float((dn < -0.1).mean() * 100), 2),
            "vegetation_gain_pct": round(float((dn > 0.1).mean() * 100), 2),
            "warming_gt_1C_pct": round(float((dl > 1).mean() * 100), 2),
            "lulc_transitions": transitions[:15]}


def forecast(city_id: str, variable: str, horizon: int = 5) -> dict:
    """Linear-trend extrapolation with a 95% prediction interval (simple, transparent baseline)."""
    s = sat.get_features(city_id).groupby("year")[variable].mean()
    x, y = s.index.values.astype(float), s.values
    n = len(x)
    lr = stats.linregress(x, y)
    resid = y - (lr.intercept + lr.slope * x)
    se = np.sqrt((resid ** 2).sum() / (n - 2))
    t = stats.t.ppf(0.975, n - 2)
    out = []
    for h in range(1, horizon + 1):
        xf = x[-1] + h
        pred = lr.intercept + lr.slope * xf
        w = t * se * np.sqrt(1 + 1 / n + (xf - x.mean()) ** 2 / ((x - x.mean()) ** 2).sum())
        out.append({"year": int(xf), "forecast": round(float(pred), 4),
                    "lower": round(float(pred - w), 4), "upper": round(float(pred + w), 4)})
    return {"city": city_id, "variable": variable, "method": "OLS linear trend",
            "history": [{"year": int(a), "value": round(float(b), 4)} for a, b in zip(x, y)],
            "forecast": out, "note": "Baseline extrapolation; does not model policy or climate scenarios."}
