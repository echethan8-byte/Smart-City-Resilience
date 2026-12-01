"""KPIs, rule-based insights and city comparison for the dashboard pages."""
from app.services import city_service, satellite_service as sat, spatial_service, timeseries_service, vulnerability_service


def kpis(city_id: str, year: int) -> dict:
    df = sat.get_features(city_id)
    first = int(df.year.min())
    d, d0 = df[df.year == year], df[df.year == first]
    v = vulnerability_service.summary(city_id, year)
    hs = spatial_service.hotspots_geojson(city_id, year)["properties"]["counts"]
    return {"city": city_id, "year": year, "data_source": sat.data_source(city_id), "n_cells": int(len(d)),
            "mean_lst_c": round(float(d.lst.mean()), 2), "lst_change_since_start_c": round(float(d.lst.mean() - d0.lst.mean()), 2),
            "mean_ndvi": round(float(d.ndvi.mean()), 3), "ndvi_change_since_start": round(float(d.ndvi.mean() - d0.ndvi.mean()), 3),
            "mean_suhi_c": round(float(d.suhi.mean()), 2), "green_cover_pct": round(float((d.ndvi >= 0.3).mean() * 100), 1),
            "built_up_pct": round(float((d.lulc == 1).mean() * 100), 1),
            "heat_hotspot_cells": int(sum(n for k, n in hs.items() if k.startswith("hot"))),
            "high_vulnerability_pct": v["high_or_very_high_pct"], "baseline_year": first}


def insights(city_id: str, year: int) -> list[dict]:
    k = kpis(city_id, year)
    tr = timeseries_service.trend(city_id, "lst")
    out = []
    add = lambda sev, msg: out.append({"severity": sev, "message": msg})
    if tr["significant_5pct"] and tr["slope_per_year"] > 0:
        add("high", f"Mean LST is rising {tr['slope_per_year']:.2f} °C/yr (p={tr['p_value_ols']:.3f}); "
                    f"{tr['total_change']:+.2f} °C over {tr['years'][0]}–{tr['years'][1]}.")
    if k["ndvi_change_since_start"] < -0.02:
        add("high", f"Vegetation has declined (NDVI {k['ndvi_change_since_start']:+.3f} since {k['baseline_year']}); "
                    "prioritise tree cover in the least-green, hottest cells.")
    if k["mean_suhi_c"] > 2:
        add("medium", f"Average surface urban heat island intensity is {k['mean_suhi_c']} °C vs the rural reference.")
    if k["heat_hotspot_cells"]:
        add("medium", f"{k['heat_hotspot_cells']} cells are statistically significant heat hotspots (Gi*, 90%+); "
                      "see the Hotspots tab on the Green Space page for locations.")
    add("info", f"{k['green_cover_pct']}% of cells have NDVI ≥ 0.3; {k['built_up_pct']}% are classified built-up.")
    if k["data_source"] == "synthetic_demo":
        add("warning", "Figures come from SYNTHETIC DEMO data, not satellite observations. Add "
                       f"data/features/{city_id}_features.csv to use real data.")
    return out


def compare(year: int) -> list[dict]:
    res = []
    for c in city_service.list_cities():
        if c.has_boundary:
            res.append(kpis(c.id, year))
        else:
            res.append({"city": c.id, "available": False, "reason": "boundary missing"})
    return res
