"""Spectral index formulas, LULC rules and per-city index summaries."""
import numpy as np
import pandas as pd

INDEX_DEFS = {
    "ndvi": {"name": "Normalized Difference Vegetation Index", "formula": "(NIR - Red) / (NIR + Red)",
             "landsat8_bands": "(B5 - B4) / (B5 + B4)", "unit": "index", "range": [-1, 1]},
    "ndbi": {"name": "Normalized Difference Built-up Index", "formula": "(SWIR1 - NIR) / (SWIR1 + NIR)",
             "landsat8_bands": "(B6 - B5) / (B6 + B5)", "unit": "index", "range": [-1, 1]},
    "ndwi": {"name": "Normalized Difference Water Index (McFeeters)", "formula": "(Green - NIR) / (Green + NIR)",
             "landsat8_bands": "(B3 - B5) / (B3 + B5)", "unit": "index", "range": [-1, 1]},
    "lst": {"name": "Land Surface Temperature", "formula": "Landsat Collection 2 ST_B10 * 0.00341802 + 149.0 - 273.15",
            "landsat8_bands": "ST_B10", "unit": "°C", "range": None},
    "suhi": {"name": "Surface Urban Heat Island intensity", "formula": "LST - mean LST of rural reference cells",
             "landsat8_bands": "derived from LST", "unit": "°C", "range": None},
}


def _nd(a, b):
    a, b = np.asarray(a, float), np.asarray(b, float)
    with np.errstate(divide="ignore", invalid="ignore"):
        return np.where((a + b) == 0, np.nan, (a - b) / (a + b))


def ndvi(nir, red):
    return _nd(nir, red)


def ndbi(swir1, nir):
    return _nd(swir1, nir)


def ndwi(green, nir):
    return _nd(green, nir)


def lst_from_landsat_st(st_b10_dn):
    """Landsat Collection 2 Level-2 surface temperature (DN) -> °C."""
    return np.asarray(st_b10_dn, float) * 0.00341802 + 149.0 - 273.15


def suhi(lst: np.ndarray, rural_mask: np.ndarray) -> np.ndarray:
    return lst - np.nanmean(lst[rural_mask])


def classify_lulc(ndvi_, ndbi_, ndwi_):
    """Rule-based LULC (1 built-up, 2 dense veg, 3 water, 4 barren, 5 crop/grass)."""
    ndvi_, ndbi_, ndwi_ = map(np.asarray, (ndvi_, ndbi_, ndwi_))
    out = np.full(ndvi_.shape, 4, dtype=np.int8)
    out[ndvi_ >= 0.25] = 5
    out[ndvi_ >= 0.50] = 2
    out[(ndbi_ > 0.0) & (ndvi_ < 0.25)] = 1
    out[ndwi_ > 0.15] = 3
    return out


def summary(df: pd.DataFrame, year: int) -> dict:
    d = df[df.year == year]
    out = {}
    for k in ("ndvi", "ndbi", "ndwi", "lst", "suhi"):
        s = d[k]
        out[k] = {"mean": round(float(s.mean()), 4), "median": round(float(s.median()), 4),
                  "std": round(float(s.std()), 4), "min": round(float(s.min()), 4),
                  "max": round(float(s.max()), 4), "p10": round(float(s.quantile(.1)), 4),
                  "p90": round(float(s.quantile(.9)), 4), "unit": INDEX_DEFS[k]["unit"]}
    return {"year": year, "n_cells": int(len(d)), "indices": out}
