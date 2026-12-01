"""Google Earth Engine export of per-cell Landsat indices.

NOT exercised by the test-suite (needs your GEE credentials). Run it through
`python scripts/download_data.py --city delhi`; it writes data/features/<city>_features.csv,
which the API then uses automatically instead of the synthetic demo data.
"""
import logging

import pandas as pd

from app.core.config import get_config, settings
from app.services import city_service, index_service
from app.utils.geo_utils import make_grid

log = logging.getLogger(__name__)


def init_ee():
    import ee  # imported lazily: optional dependency (pip install earthengine-api)

    if settings.GEE_SERVICE_ACCOUNT and settings.GEE_KEY_FILE:
        creds = ee.ServiceAccountCredentials(settings.GEE_SERVICE_ACCOUNT, settings.GEE_KEY_FILE)
        ee.Initialize(creds, project=settings.GEE_PROJECT)
    else:
        ee.Initialize(project=settings.GEE_PROJECT)
    return ee


def _composite(ee, geom, year: int, months: tuple[int, int]):
    def prep(img):
        qa = img.select("QA_PIXEL")
        clear = qa.bitwiseAnd(1 << 3).eq(0).And(qa.bitwiseAnd(1 << 4).eq(0))   # no cloud / shadow
        sr = img.select("SR_B.").multiply(0.0000275).add(-0.2)
        st = img.select("ST_B10").multiply(0.00341802).add(149.0).subtract(273.15).rename("LST")
        nd = lambda a, b, n: sr.normalizedDifference([a, b]).rename(n)
        return (sr.addBands(st)
                .addBands(nd("SR_B5", "SR_B4", "NDVI"))
                .addBands(nd("SR_B6", "SR_B5", "NDBI"))
                .addBands(nd("SR_B3", "SR_B5", "NDWI"))
                .updateMask(clear))

    col = (ee.ImageCollection("LANDSAT/LC08/C02/T1_L2").merge(ee.ImageCollection("LANDSAT/LC09/C02/T1_L2"))
           .filterBounds(geom).filter(ee.Filter.calendarRange(year, year, "year"))
           .filter(ee.Filter.calendarRange(months[0], months[1], "month")).map(prep))
    return col.median().select(["NDVI", "NDBI", "NDWI", "LST"])


def export_city_features(city_id: str, batch: int = 800) -> pd.DataFrame:
    ee = init_ee()
    cfg = get_config()["analysis"]
    city = city_service.get_ready_city(city_id)
    step = cfg["grid_step_deg"]
    lon, lat = make_grid(city.geom, step)
    h = step / 2
    rows = []
    for year in range(cfg["start_year"], cfg["end_year"] + 1):
        img = _composite(ee, ee.Geometry(city.geom.__geo_interface__), year, tuple(cfg["season"]))
        for i in range(0, len(lon), batch):
            sl = slice(i, i + batch)
            feats = [ee.Feature(ee.Geometry.Rectangle([x - h, y - h, x + h, y + h]), {"i": int(k)})
                     for k, (x, y) in enumerate(zip(lon[sl], lat[sl]), start=i)]
            res = img.reduceRegions(ee.FeatureCollection(feats), ee.Reducer.mean(), scale=30).getInfo()
            for f in res["features"]:
                p = f["properties"]
                if p.get("LST") is None:
                    continue
                k = p["i"]
                rows.append({"cell_id": f"{city_id[:3]}-{k:05d}", "year": year, "lat": lat[k], "lon": lon[k],
                             "ndvi": p["NDVI"], "ndbi": p["NDBI"], "ndwi": p["NDWI"], "lst": p["LST"]})
        log.info("%s %s done", city_id, year)
    df = pd.DataFrame(rows)
    settings.features_dir.mkdir(parents=True, exist_ok=True)
    out = settings.features_dir / f"{city_id}_features.csv"
    df.to_csv(out, index=False)
    log.info("Wrote %s (%d rows)", out, len(df))
    return df
