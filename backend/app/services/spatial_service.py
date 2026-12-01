"""Spatial analysis: map layers, Getis-Ord Gi* hotspots, Moran's I, green space, urban heat."""
import numpy as np
import pandas as pd
from scipy import stats
from sklearn.neighbors import NearestNeighbors

from app.core.config import get_config
from app.services import satellite_service as sat
from app.utils.geo_utils import cell_polygon


def _step() -> float:
    return get_config()["analysis"]["grid_step_deg"]


def layer_geojson(city_id: str, year: int, variable: str) -> dict:
    d = sat.year_df(city_id, year)
    step = _step()
    feats = [{"type": "Feature", "id": r.cell_id,
              "properties": {"cell_id": r.cell_id, "value": round(float(getattr(r, variable)), 4), "lulc": int(r.lulc)},
              "geometry": cell_polygon(r.lon, r.lat, step)} for r in d.itertuples()]
    return {"type": "FeatureCollection", "properties": {"city": city_id, "year": year, "variable": variable,
            "data_source": sat.data_source(city_id)}, "features": feats}


def _knn(d: pd.DataFrame, k: int, include_self: bool):
    xy = np.c_[d.lon.values * np.cos(np.radians(d.lat.values)), d.lat.values]
    nn = NearestNeighbors(n_neighbors=min(k + 1, len(d))).fit(xy)
    idx = nn.kneighbors(xy, return_distance=False)
    return idx if include_self else idx[:, 1:]


def getis_ord(city_id: str, year: int, variable: str = "lst") -> pd.DataFrame:
    d = sat.year_df(city_id, year)
    k = get_config()["analysis"]["hotspot_neighbors"]
    x = d[variable].values.astype(float)
    n = len(x)
    idx = _knn(d, k, include_self=True)
    w = idx.shape[1]
    s = x.std(ddof=0)
    z = (x[idx].sum(1) - x.mean() * w) / (s * np.sqrt((n * w - w ** 2) / (n - 1)))
    p = 2 * (1 - stats.norm.cdf(np.abs(z)))
    cls = np.select([z >= 2.58, z >= 1.96, z >= 1.65, z <= -2.58, z <= -1.96, z <= -1.65],
                    ["hot_99", "hot_95", "hot_90", "cold_99", "cold_95", "cold_90"], "not_significant")
    return d.assign(gi_z=z, gi_p=p, gi_class=cls)


def hotspots_geojson(city_id: str, year: int, variable: str = "lst") -> dict:
    g = getis_ord(city_id, year, variable)
    step = _step()
    feats = [{"type": "Feature", "id": r.cell_id,
              "properties": {"cell_id": r.cell_id, "z": round(float(r.gi_z), 3), "p": round(float(r.gi_p), 4),
                             "class": r.gi_class, "value": round(float(getattr(r, variable)), 3)},
              "geometry": cell_polygon(r.lon, r.lat, step)} for r in g.itertuples()]
    counts = g.gi_class.value_counts().to_dict()
    return {"type": "FeatureCollection", "properties": {"city": city_id, "year": year, "variable": variable,
            "counts": counts, "method": "Getis-Ord Gi* (k-nearest neighbours, binary weights)",
            "data_source": sat.data_source(city_id)}, "features": feats}


def morans_i(city_id: str, year: int, variable: str = "lst", permutations: int = 199) -> dict:
    d = sat.year_df(city_id, year)
    k = get_config()["analysis"]["hotspot_neighbors"]
    x = d[variable].values.astype(float)
    z = x - x.mean()
    idx = _knn(d, k, include_self=False)
    stat = lambda zz: (len(zz) * (zz * zz[idx].mean(1)).sum()) / (len(zz) * (zz ** 2).sum())
    I = stat(z)
    rng = np.random.default_rng(0)
    perm = np.array([stat(rng.permutation(z)) for _ in range(permutations)])
    p = (1 + (np.abs(perm) >= abs(I)).sum()) / (permutations + 1)
    return {"city": city_id, "year": year, "variable": variable, "morans_i": round(float(I), 4),
            "expected_i": round(-1 / (len(x) - 1), 5), "p_value": round(float(p), 4),
            "permutations": permutations, "interpretation": "clustered" if I > 0 and p < 0.05 else
            "dispersed" if I < 0 and p < 0.05 else "random"}


def green_space(city_id: str, years: list[int] | None = None) -> dict:
    df = sat.get_features(city_id)
    out = []
    for y, d in df.groupby("year"):
        if years and y not in years:
            continue
        out.append({"year": int(y), "mean_ndvi": round(float(d.ndvi.mean()), 4),
                    "green_cover_pct": round(float((d.ndvi >= 0.3).mean() * 100), 2),
                    "dense_vegetation_pct": round(float((d.lulc == 2).mean() * 100), 2),
                    "low_green_pct": round(float((d.ndvi < 0.15).mean() * 100), 2),
                    "water_pct": round(float((d.lulc == 3).mean() * 100), 2)})
    return {"city": city_id, "definition": "green cover = share of cells with NDVI >= 0.3", "series": out}


def lulc_distribution(city_id: str, year: int) -> list[dict]:
    names = {int(k): v for k, v in get_config()["lulc_classes"].items()}
    d = sat.year_df(city_id, year)
    share = d.lulc.value_counts(normalize=True).sort_index()
    return [{"code": int(k), "class": names.get(int(k), str(k)), "share_pct": round(float(v * 100), 2)}
            for k, v in share.items()]


def urban_heat(city_id: str, year: int, top: int = 15) -> dict:
    d = sat.year_df(city_id, year)
    hot = d.nlargest(top, "lst")
    return {"city": city_id, "year": year,
            "suhi_mean": round(float(d.suhi.mean()), 3), "suhi_max": round(float(d.suhi.max()), 3),
            "lst_mean": round(float(d.lst.mean()), 3), "lst_max": round(float(d.lst.max()), 3),
            "share_cells_suhi_gt_2C_pct": round(float((d.suhi > 2).mean() * 100), 2),
            "correlations": {"lst_vs_ndvi": round(float(d.lst.corr(d.ndvi)), 3),
                             "lst_vs_ndbi": round(float(d.lst.corr(d.ndbi)), 3),
                             "lst_vs_ndwi": round(float(d.lst.corr(d.ndwi)), 3)},
            "hottest_cells": [{"cell_id": r.cell_id, "lat": round(r.lat, 5), "lon": round(r.lon, 5),
                               "lst": round(float(r.lst), 2), "suhi": round(float(r.suhi), 2),
                               "ndvi": round(float(r.ndvi), 3)} for r in hot.itertuples()]}


def spatial_statistics(city_id: str, year: int) -> dict:
    return {"morans_i": {v: morans_i(city_id, year, v) for v in ("lst", "ndvi")},
            "hotspot_counts": hotspots_geojson(city_id, year)["properties"]["counts"]}
