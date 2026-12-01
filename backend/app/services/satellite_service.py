"""Per-cell feature table (cell x year) for each city.

Source priority:
 1. data/features/<city>_features.csv   -> "observed" (your real Landsat/GEE-derived data)
 2. otherwise a deterministic SYNTHETIC DEMO dataset generated inside the real city boundary.
    It exists so the API/dashboard can be developed end-to-end; it is NOT satellite data and
    every response carries `data_source: "synthetic_demo"`.

Required CSV columns: cell_id, year, lat, lon, ndvi, ndbi, ndwi, lst
Optional: suhi, lulc, pop_density
"""
import hashlib
import logging
from functools import lru_cache

import numpy as np
import pandas as pd

from app.core.config import get_config, settings
from app.services import city_service, index_service
from app.utils.geo_utils import haversine_km, make_grid

log = logging.getLogger(__name__)
REQUIRED = ["cell_id", "year", "lat", "lon", "ndvi", "ndbi", "ndwi", "lst"]

SOURCES = [
    {"id": "landsat", "name": "Landsat 8/9 Collection 2 Level-2", "resolution_m": 30,
     "used_for": "NDVI, NDBI, NDWI, LST", "gee_id": ["LANDSAT/LC08/C02/T1_L2", "LANDSAT/LC09/C02/T1_L2"]},
    {"id": "sentinel", "name": "Sentinel-2 SR Harmonized", "resolution_m": 10,
     "used_for": "LULC refinement (optional)", "gee_id": ["COPERNICUS/S2_SR_HARMONIZED"]},
    {"id": "modis", "name": "MODIS MOD11A2 LST 8-day", "resolution_m": 1000,
     "used_for": "Long-term LST cross-check (optional)", "gee_id": ["MODIS/061/MOD11A2"]},
]


def features_path(city_id: str):
    return settings.features_dir / f"{city_id}_features.csv"


def data_source(city_id: str) -> str:
    return "observed" if features_path(city_id).exists() else "synthetic_demo"


def _seed(city_id: str) -> int:
    return int(hashlib.md5(city_id.encode()).hexdigest()[:8], 16)


def _synthetic(city) -> pd.DataFrame:
    cfg = get_config()["analysis"]
    step = cfg["grid_step_deg"]
    rng = np.random.default_rng(_seed(city.id))
    lon, lat = make_grid(city.geom, step)
    n = len(lon)
    cid = np.array([f"{city.id[:3]}-{i:05d}" for i in range(n)])
    # distance from centre (0 = core, 1 = periphery) -> built-up gradient with a spatially smooth field
    d = haversine_km(city.center[0], city.center[1], lat, lon)
    r = np.clip(d / np.percentile(d, 98), 0, 1)
    smooth = np.zeros(n)
    for _ in range(6):                                  # a few random blobs = spatial autocorrelation
        cx, cy = rng.choice(lon), rng.choice(lat)
        w = rng.uniform(0.03, 0.09)
        smooth += rng.normal(0, 0.18) * np.exp(-(((lon - cx) ** 2 + (lat - cy) ** 2) / (2 * w ** 2)))
    base_built = np.clip(0.88 - 0.62 * r + smooth + rng.normal(0, 0.04, n), 0.03, 0.97)
    water = rng.random(n) < 0.015
    rural = r >= np.percentile(r, 100 - cfg["uhi_reference_percentile"])
    rows = []
    for year in range(cfg["start_year"], cfg["end_year"] + 1):
        t = year - cfg["start_year"]
        built = np.clip(base_built + 0.006 * t * (1.2 - r) + rng.normal(0, 0.01, n), 0.02, 0.98)
        nd_veg = np.clip(0.70 - 0.62 * built - 0.003 * t + smooth * 0.3 + rng.normal(0, 0.04, n), -0.05, 0.9)
        nd_bu = np.clip(0.50 * built - 0.22 + rng.normal(0, 0.03, n), -0.5, 0.6)
        nd_w = np.clip(-0.35 + 0.25 * nd_veg + rng.normal(0, 0.03, n), -0.8, 0.5)
        nd_w[water] = rng.uniform(0.2, 0.5, water.sum())
        lst = 29 + 8.5 * built - 5.0 * np.clip(nd_veg, 0, 1) + 0.07 * t + rng.normal(0, 0.8, n)
        lst[water] -= 5
        yr_effect = rng.normal(0, 0.5)                  # year-to-year weather
        lst = lst + yr_effect
        rows.append(pd.DataFrame({"cell_id": cid, "year": year, "lat": lat, "lon": lon, "ndvi": nd_veg,
                                  "ndbi": nd_bu, "ndwi": nd_w, "lst": lst, "_rural": rural}))
    return pd.concat(rows, ignore_index=True)


def _finalise(df: pd.DataFrame, city) -> pd.DataFrame:
    cfg = get_config()["analysis"]
    df = df.copy()
    if "suhi" not in df:
        rural = df.pop("_rural") if "_rural" in df else None
        if rural is None:  # observed data: reference = outermost cells by distance from centre
            d = haversine_km(city.center[0], city.center[1], df.lat.values, df.lon.values)
            rural = d >= np.percentile(d, 100 - cfg["uhi_reference_percentile"])
            rural = pd.Series(rural, index=df.index)
        ref = df[rural].groupby("year").lst.mean()
        df["suhi"] = df.lst - df.year.map(ref)
    df = df.drop(columns=["_rural"], errors="ignore")
    if "lulc" not in df:
        df["lulc"] = index_service.classify_lulc(df.ndvi.values, df.ndbi.values, df.ndwi.values)
    df["year"] = df.year.astype(int)
    return df.sort_values(["year", "cell_id"]).reset_index(drop=True)


@lru_cache(maxsize=8)
def get_features(city_id: str) -> pd.DataFrame:
    city = city_service.get_ready_city(city_id)
    p = features_path(city_id)
    if p.exists():
        df = pd.read_csv(p)
        missing = [c for c in REQUIRED if c not in df.columns]
        if missing:
            raise ValueError(f"{p.name} is missing columns: {missing}")
        df = df.dropna(subset=["ndvi", "ndbi", "ndwi", "lst"])
        log.info("Loaded observed features for %s (%d rows)", city_id, len(df))
    else:
        df = _synthetic(city)
        log.warning("No %s - using SYNTHETIC DEMO data for %s", p.name, city_id)
    return _finalise(df, city)


def year_df(city_id: str, year: int) -> pd.DataFrame:
    df = get_features(city_id)
    d = df[df.year == year]
    if d.empty:
        raise ValueError(f"No data for {city_id} in {year}")
    return d.reset_index(drop=True)


def sources_info() -> list[dict]:
    return SOURCES


def coverage(city_id: str) -> dict:
    df = get_features(city_id)
    return {"city": city_id, "data_source": data_source(city_id), "years": sorted(df.year.unique().tolist()),
            "cells_per_year": df.groupby("year").size().to_dict(), "rows": int(len(df)),
            "grid_step_deg": get_config()["analysis"]["grid_step_deg"]}
