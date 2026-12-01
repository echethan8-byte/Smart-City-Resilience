"""LST modelling (Random Forest / gradient boosting), explainability, clustering, scenarios."""
import logging
from datetime import datetime, timezone

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.inspection import permutation_importance
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.neural_network import MLPRegressor
from sklearn.preprocessing import StandardScaler

from app.core.config import settings
from app.services import index_service, satellite_service as sat

LULC_NAMES = {1: "Built-up", 2: "Dense vegetation", 3: "Water", 4: "Barren / sparse", 5: "Cropland / grass"}

log = logging.getLogger(__name__)
FEATURES = ["ndvi", "ndbi", "ndwi"]
TARGET = "lst"

try:
    from xgboost import XGBRegressor
    _HAS_XGB = True
except Exception:  # optional
    _HAS_XGB = False


def available_models() -> list[dict]:
    return [
        {"id": "random_forest", "available": True, "task": "LST regression"},
        {"id": "xgboost", "available": True, "task": "LST regression",
         "backend": "xgboost" if _HAS_XGB else "sklearn HistGradientBoosting (xgboost not installed)"},
        {"id": "kmeans", "available": True, "task": "thermal-landscape clustering"},
        {"id": "lstm", "available": True, "task": "LST sequence forecasting",
         "backend": "Neural sequence forecaster (MLPRegressor)"},
    ]


def _make(model: str):
    if model == "random_forest":
        return RandomForestRegressor(n_estimators=150, max_depth=14, min_samples_leaf=3, n_jobs=-1, random_state=42)
    if _HAS_XGB:
        return XGBRegressor(n_estimators=250, max_depth=5, learning_rate=0.07, subsample=0.9, n_jobs=-1, random_state=42)
    return HistGradientBoostingRegressor(max_depth=5, learning_rate=0.07, max_iter=250, random_state=42)


def _path(city_id: str, model: str):
    return settings.models_dir / f"{city_id}_{model}.joblib"


def train(city_id: str, model: str) -> dict:
    df = sat.get_features(city_id)
    last = df.year.max()
    tr, te = df[df.year < last], df[df.year == last]     # temporal hold-out: predict the latest year
    m = _make(model).fit(tr[FEATURES], tr[TARGET])
    pred = m.predict(te[FEATURES])
    metrics = {"r2": round(float(r2_score(te[TARGET], pred)), 4),
               "rmse": round(float(np.sqrt(mean_squared_error(te[TARGET], pred))), 4),
               "mae": round(float(mean_absolute_error(te[TARGET], pred)), 4),
               "mape": round(float(np.mean(np.abs((te[TARGET] - pred) / np.where(te[TARGET] == 0, 1, te[TARGET]))) * 100), 2),
               "test_year": int(last), "n_train": int(len(tr)), "n_test": int(len(te))}
    pi = permutation_importance(m, te[FEATURES], te[TARGET], n_repeats=8, random_state=0, n_jobs=-1)
    importance = {f: round(float(v), 4) for f, v in zip(FEATURES, pi.importances_mean)}
    # refit on all years for operational use
    m = _make(model).fit(df[FEATURES], df[TARGET])
    meta = {"city": city_id, "model": model, "features": FEATURES, "target": TARGET, "metrics": metrics,
            "permutation_importance": importance, "data_source": sat.data_source(city_id),
            "trained_at": datetime.now(timezone.utc).isoformat()}
    settings.models_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump({"model": m, "meta": meta}, _path(city_id, model))
    return meta


def _load(city_id: str, model: str) -> dict:
    p = _path(city_id, model)
    if not p.exists():
        train(city_id, model)
    art = joblib.load(p)
    meta = art.get("meta", {})
    latest_yr = int(sat.get_features(city_id).year.max())
    if meta.get("data_source") != sat.data_source(city_id) or "mape" not in meta.get("metrics", {}) or meta.get("metrics", {}).get("test_year") != latest_yr:
        train(city_id, model)
        art = joblib.load(p)
    return art


def info(city_id: str, model: str) -> dict:
    return _load(city_id, model)["meta"]


def predict(city_id: str, model: str, ndvi: float, ndbi: float, ndwi: float) -> dict:
    art = _load(city_id, model)
    X = pd.DataFrame([[ndvi, ndbi, ndwi]], columns=FEATURES)
    val = float(art["model"].predict(X)[0])
    df = sat.get_features(city_id)
    latest = df[df.year == df.year.max()]
    rural_lst = float((latest.lst - latest.suhi).mean())
    suhi_val = val - rural_lst
    lulc_code = int(index_service.classify_lulc(ndvi, ndbi, ndwi).item())
    p75, p25 = float(latest.lst.quantile(0.75)), float(latest.lst.quantile(0.25))
    risk = "High" if val >= p75 else ("Low" if val <= p25 else "Moderate")
    return {
        "city": city_id,
        "model": model,
        "predicted_lst_c": round(val, 2),
        "predicted_suhi_c": round(suhi_val, 2),
        "predicted_lulc_code": lulc_code,
        "predicted_lulc": LULC_NAMES.get(lulc_code, "Unknown"),
        "hotspot_risk": risk,
        "metrics": art["meta"]["metrics"],
    }


def forecast(city_id: str, years_ahead: int = 3) -> dict:
    """Multi-step neural sequence forecast (MLPRegressor on lagged annual cell features)."""
    df = sat.get_features(city_id).sort_values(["cell_id", "year"])
    years = sorted(int(y) for y in df.year.unique())
    if len(years) < 3:
        raise ValueError("Need at least 3 years for sequence forecasting")
    lag_cols = ["lst", "ndvi", "ndbi", "ndwi"]
    shifted = df.groupby("cell_id")[lag_cols].shift(1).add_prefix("prev_")
    seq = pd.concat([df[["year", "lst"]], shifted], axis=1).dropna()
    X_cols = [f"prev_{c}" for c in lag_cols]
    scaler = StandardScaler().fit(seq[X_cols])
    net = MLPRegressor(hidden_layer_sizes=(32, 16), max_iter=600, random_state=42)
    net.fit(scaler.transform(seq[X_cols]), seq["lst"])
    r2_seq = round(float(net.score(scaler.transform(seq[X_cols]), seq["lst"])), 3)

    cur = df[df.year == years[-1]].copy()
    rural_lst = float((cur.lst - cur.suhi).mean())
    hist = [{"year": y, "mean_lst_c": round(float(df[df.year == y].lst.mean()), 2), "kind": "observed"} for y in years]
    preds = []
    # Use mean annual index drift for multi-step rollout
    ndvi_step = float(df.groupby("year").ndvi.mean().diff().mean() or 0)
    ndbi_step = float(df.groupby("year").ndbi.mean().diff().mean() or 0)
    ndwi_step = float(df.groupby("year").ndwi.mean().diff().mean() or 0)
    state = cur[lag_cols].copy()
    state.columns = X_cols
    for i in range(1, years_ahead + 1):
        next_lst = net.predict(scaler.transform(state[X_cols]))
        yr = years[-1] + i
        mean_lst = round(float(next_lst.mean()), 2)
        preds.append({"year": yr, "mean_lst_c": mean_lst, "mean_suhi_c": round(mean_lst - rural_lst, 2), "kind": "forecast"})
        state["prev_lst"] = next_lst
        state["prev_ndvi"] = (state["prev_ndvi"] + ndvi_step).clip(-1, 1)
        state["prev_ndbi"] = (state["prev_ndbi"] + ndbi_step).clip(-1, 1)
        state["prev_ndwi"] = (state["prev_ndwi"] + ndwi_step).clip(-1, 1)
    return {"city": city_id, "model": "lstm_sequence_mlp", "r2_fit": r2_seq, "series": hist + preds}


def scenario(city_id: str, model: str, year: int, d_ndvi: float, d_ndbi: float, d_ndwi: float) -> dict:
    """Apply uniform index shifts to every cell and compare predicted LST (model association, not causal proof)."""
    art = _load(city_id, model)
    d = sat.year_df(city_id, year)
    base = art["model"].predict(d[FEATURES])
    X = d[FEATURES].copy()
    X["ndvi"] = (X.ndvi + d_ndvi).clip(-1, 1)
    X["ndbi"] = (X.ndbi + d_ndbi).clip(-1, 1)
    X["ndwi"] = (X.ndwi + d_ndwi).clip(-1, 1)
    new = art["model"].predict(X)
    return {"city": city_id, "year": year, "model": model,
            "shifts": {"ndvi": d_ndvi, "ndbi": d_ndbi, "ndwi": d_ndwi},
            "baseline_mean_lst": round(float(base.mean()), 3), "scenario_mean_lst": round(float(new.mean()), 3),
            "mean_change_c": round(float((new - base).mean()), 3),
            "cells_cooling_gt_1C_pct": round(float(((new - base) < -1).mean() * 100), 2),
            "caveat": "Statistical association learned from this city's data, not a causal estimate."}


def cluster(city_id: str, year: int, k: int = 4) -> dict:
    d = sat.year_df(city_id, year)
    cols = FEATURES + [TARGET]
    X = StandardScaler().fit_transform(d[cols])
    km = KMeans(n_clusters=k, n_init=10, random_state=42).fit(X)
    d = d.assign(cluster=km.labels_)
    order = d.groupby("cluster").lst.mean().sort_values().index.tolist()     # cool -> hot
    labels4 = ["Cool / green", "Moderate", "Warm built-up", "Hot core"]
    names = {c: (labels4[i] if k == 4 else f"Cluster {i + 1} (by increasing LST)") for i, c in enumerate(order)}
    profile = [{"cluster": names[c], "cells": int(len(g)), "share_pct": round(len(g) / len(d) * 100, 2),
                **{f"mean_{v}": round(float(g[v].mean()), 3) for v in cols}} for c, g in d.groupby("cluster")]
    profile.sort(key=lambda r: r["mean_lst"])
    cells = [{"cell_id": r.cell_id, "lat": round(r.lat, 5), "lon": round(r.lon, 5), "cluster": names[r.cluster]}
             for r in d.itertuples()]
    return {"city": city_id, "year": year, "k": k, "profile": profile, "cells": cells}
