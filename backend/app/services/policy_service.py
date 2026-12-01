"""Policy evaluation: nearest-neighbour matching on pre-period characteristics + difference-in-differences."""
import numpy as np
import pandas as pd
from fastapi import HTTPException
from scipy import stats

from app.core.config import settings
from app.services import satellite_service as sat
from app.utils.geo_utils import haversine_km

OUTCOMES = ["lst", "ndvi", "suhi", "ndbi", "ndwi"]


def load_interventions(city: str | None = None) -> pd.DataFrame:
    df = pd.read_csv(settings.interventions_csv)
    return df[df.city == city] if city else df


def get_intervention(iid: str) -> dict:
    df = load_interventions()
    row = df[df.intervention_id == iid]
    if row.empty:
        raise HTTPException(404, f"Unknown intervention '{iid}'")
    return row.iloc[0].to_dict()


def evaluate(iv: dict) -> dict:
    city = iv["city"]
    df = sat.get_features(city)
    start = int(iv["start_year"])
    pre_years = sorted(y for y in df.year.unique() if y < start)
    post_years = sorted(y for y in df.year.unique() if y >= start + 1)   # start year itself = implementation year
    if len(pre_years) < 2 or not post_years:
        raise ValueError(f"Need >=2 pre-years and >=1 post-year around start_year={start}")

    cells = df.drop_duplicates("cell_id")[["cell_id", "lat", "lon"]].reset_index(drop=True)
    dist = haversine_km(iv["lat"], iv["lon"], cells.lat.values, cells.lon.values)
    treated_ids = cells.cell_id[dist <= iv["radius_km"]].values
    pool_ids = cells.cell_id[dist > 2 * iv["radius_km"]].values          # buffer avoids spillover contamination
    if len(treated_ids) < 3:
        raise ValueError("Fewer than 3 cells inside the intervention radius; increase radius_km")

    pre = df[df.year.isin(pre_years)].groupby("cell_id")[["lst", "ndvi", "ndbi"]].mean()
    pre_cov = df[df.year.isin(pre_years)].groupby("cell_id")[["lst", "ndvi", "ndbi", "ndwi", "suhi"]].mean()
    post = df[df.year.isin(post_years)].groupby("cell_id")[OUTCOMES].mean()
    pre_out = df[df.year.isin(pre_years)].groupby("cell_id")[OUTCOMES].mean()

    T, C = pre.loc[treated_ids], pre.loc[pool_ids]
    mu, sd = C.mean(), C.std().replace(0, 1)
    from sklearn.neighbors import NearestNeighbors
    nn = NearestNeighbors(n_neighbors=1).fit(((C - mu) / sd).values)
    _, j = nn.kneighbors(((T - mu) / sd).values)
    matched_ids = C.index.values[j[:, 0]]
    balance = {v: {"treated_pre_mean": round(float(pre_cov.loc[treated_ids, v].mean()), 3),
                   "matched_control_pre_mean": round(float(pre_cov.loc[matched_ids, v].mean()), 3),
                   "all_pool_pre_mean": round(float(pre_cov.loc[pool_ids, v].mean()), 3)}
               for v in ["lst", "ndvi", "ndbi", "ndwi", "suhi"]}

    res = {}
    for v in OUTCOMES:
        d_t = post.loc[treated_ids, v].values - pre_out.loc[treated_ids, v].values
        d_c = post.loc[matched_ids, v].values - pre_out.loc[matched_ids, v].values
        diff = d_t - d_c
        att = float(diff.mean())
        se = float(diff.std(ddof=1) / np.sqrt(len(diff))) if len(diff) > 1 else float("nan")
        p = float(stats.ttest_1samp(diff, 0).pvalue) if len(diff) > 1 else float("nan")
        res[v] = {"att": round(att, 4), "se": round(se, 4),
                  "ci95": [round(att - 1.96 * se, 4), round(att + 1.96 * se, 4)], "p_value": round(p, 5),
                  "treated_change": round(float(d_t.mean()), 4), "control_change": round(float(d_c.mean()), 4),
                  "significant_5pct": bool(p < 0.05)}

    # parallel-trends check on pre-period LST slopes
    pt = None
    if len(pre_years) >= 3:
        g = df[df.year.isin(pre_years)]
        st = g[g.cell_id.isin(treated_ids)].groupby("year").lst.mean()
        sc = g[g.cell_id.isin(matched_ids)].groupby("year").lst.mean()
        pt = {"treated_pre_slope": round(float(np.polyfit(st.index, st.values, 1)[0]), 4),
              "control_pre_slope": round(float(np.polyfit(sc.index, sc.values, 1)[0]), 4)}
        pt["slope_gap"] = round(pt["treated_pre_slope"] - pt["control_pre_slope"], 4)

    cell_lookup = cells.set_index("cell_id")[["lat", "lon"]]
    treated_pts = [{"cell_id": str(cid), "lat": round(float(cell_lookup.loc[cid, "lat"]), 4),
                    "lon": round(float(cell_lookup.loc[cid, "lon"]), 4)} for cid in treated_ids]
    control_pts = [{"cell_id": str(cid), "lat": round(float(cell_lookup.loc[cid, "lat"]), 4),
                    "lon": round(float(cell_lookup.loc[cid, "lon"]), 4)} for cid in dict.fromkeys(matched_ids)]

    return {"intervention": iv, "data_source": sat.data_source(city), "design": "1:1 nearest-neighbour matching + DiD",
            "n_treated_cells": int(len(treated_ids)), "n_control_cells": int(len(set(matched_ids))),
            "treated_points": treated_pts, "control_points": control_pts,
            "pre_years": [int(y) for y in pre_years], "post_years": [int(y) for y in post_years],
            "covariate_balance": balance, "effects": res, "parallel_trends_pre_period": pt,
            "interpretation": "Negative LST ATT = treated area warmed less (or cooled more) than matched controls.",
            "caveat": ("Cell-level, observational design. Valid only if parallel trends hold and treatment dates/locations "
                       "are accurate. With synthetic demo data no real policy effect exists.")}
