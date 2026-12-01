"""City registry: loads boundaries from data/raw/city_boundaries/<city_id>/."""
import json
import logging
from dataclasses import dataclass, field
from functools import lru_cache

import shapefile  # pyshp
from fastapi import HTTPException
from pyproj import CRS, Transformer
from shapely import make_valid
from shapely.geometry import mapping, shape
from shapely.ops import transform, unary_union

from app.core.config import get_config, settings
from app.utils.geo_utils import area_km2

log = logging.getLogger(__name__)


@dataclass
class City:
    id: str
    name: str
    state: str
    center: tuple[float, float]               # lat, lon
    geom: object | None = None                # shapely geometry in EPSG:4326
    files: list[str] = field(default_factory=list)

    @property
    def has_boundary(self) -> bool:
        return self.geom is not None


def _load_shapefile(path) -> object:
    r = shapefile.Reader(str(path))
    geoms = [make_valid(shape(s.__geo_interface__)) for s in r.shapes() if s.points]
    geom = unary_union(geoms)
    prj = path.with_suffix(".prj")
    if prj.exists():
        crs = CRS.from_wkt(prj.read_text())
        if crs != CRS.from_epsg(4326):
            t = Transformer.from_crs(crs, 4326, always_xy=True).transform
            geom = transform(t, geom)
    return geom


def _load_geojson(path) -> object:
    gj = json.loads(path.read_text())
    feats = gj["features"] if gj.get("type") == "FeatureCollection" else [gj]
    geoms = [make_valid(shape(f["geometry"] if "geometry" in f else f)) for f in feats]
    return unary_union(geoms)


def _polygonal(geom):
    """Keep only polygon parts (make_valid may add stray lines/points)."""
    if geom.geom_type in ("Polygon", "MultiPolygon"):
        return geom
    parts = [g for g in getattr(geom, "geoms", []) if g.geom_type in ("Polygon", "MultiPolygon")]
    return unary_union(parts) if parts else None


@lru_cache
def _registry() -> dict[str, City]:
    cities: dict[str, City] = {}
    for cid, meta in get_config()["cities"].items():
        city = City(cid, meta["name"], meta["state"], tuple(meta["center"]))
        folder = settings.boundaries_dir / cid
        for p in sorted(folder.glob("*.shp")) + sorted(folder.glob("*.geojson")):
            try:
                g = _load_shapefile(p) if p.suffix == ".shp" else _load_geojson(p)
                g = _polygonal(g)
                if g is not None and not g.is_empty:
                    city.geom, city.files = g, [p.name]
                    break
            except Exception as exc:  # bad file shouldn't take the API down
                log.error("Could not read boundary %s: %s", p, exc)
        log.info("City %-10s boundary=%s", cid, city.files or "MISSING")
        cities[cid] = city
    return cities


def reload_cities() -> None:
    _registry.cache_clear()
    from app.services import satellite_service
    satellite_service.get_features.cache_clear()


def list_cities() -> list[City]:
    return list(_registry().values())


def get_city(city_id: str) -> City:
    c = _registry().get(city_id.lower())
    if c is None:
        raise HTTPException(404, f"Unknown city '{city_id}'. Available: {', '.join(_registry())}")
    return c


def get_ready_city(city_id: str) -> City:
    """City that must have a boundary (409 otherwise)."""
    c = get_city(city_id)
    if not c.has_boundary:
        raise HTTPException(
            409,
            f"No boundary for {c.name}. Add a shapefile to data/raw/city_boundaries/{c.id}/ "
            f"or POST it to /api/v1/cities/{c.id}/boundary",
        )
    return c


def city_summary(c: City) -> dict:
    out = {"id": c.id, "name": c.name, "state": c.state,
           "center": {"lat": c.center[0], "lon": c.center[1]},
           "boundary_available": c.has_boundary, "boundary_files": c.files}
    if c.has_boundary:
        minx, miny, maxx, maxy = c.geom.bounds
        out.update(area_km2=round(area_km2(c.geom), 1), bbox=[minx, miny, maxx, maxy],
                   centroid={"lat": c.geom.centroid.y, "lon": c.geom.centroid.x})
    return out


def boundary_geojson(c: City, simplify: float = 0.0005) -> dict:
    g = c.geom.simplify(simplify, preserve_topology=True) if simplify else c.geom
    return {"type": "FeatureCollection", "features": [
        {"type": "Feature", "properties": {"city": c.id, "name": c.name}, "geometry": mapping(g)}]}
