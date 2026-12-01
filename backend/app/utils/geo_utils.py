"""Geometry helpers: analysis grid, areas, distances, GeoJSON."""
import numpy as np
import shapely
from pyproj import Geod
from shapely.geometry import box, mapping

_GEOD = Geod(ellps="WGS84")


def area_km2(geom) -> float:
    area, _ = _GEOD.geometry_area_perimeter(geom)
    return abs(area) / 1e6


def make_grid(geom, step: float) -> tuple[np.ndarray, np.ndarray]:
    """Cell centres (lon, lat) of a regular grid whose centre falls inside `geom`.

    Deterministic for a given boundary + step, so cell ids line up between
    synthetic data, GEE exports and your own feature files.
    """
    minx, miny, maxx, maxy = geom.bounds
    xs = np.arange(minx + step / 2, maxx, step)
    ys = np.arange(miny + step / 2, maxy, step)
    xx, yy = np.meshgrid(xs, ys)
    xx, yy = xx.ravel(), yy.ravel()
    inside = shapely.contains_xy(geom, xx, yy)
    return xx[inside], yy[inside]


def cell_area_km2(lat: np.ndarray, step: float) -> np.ndarray:
    return (step * 111.32 * np.cos(np.radians(lat))) * (step * 110.57)


def cell_polygon(lon: float, lat: float, step: float) -> dict:
    h = step / 2
    return mapping(box(lon - h, lat - h, lon + h, lat + h))


def haversine_km(lat1, lon1, lat2, lon2):
    lat1, lon1, lat2, lon2 = map(np.radians, (lat1, lon1, lat2, lon2))
    a = np.sin((lat2 - lat1) / 2) ** 2 + np.cos(lat1) * np.cos(lat2) * np.sin((lon2 - lon1) / 2) ** 2
    return 2 * 6371.0088 * np.arcsin(np.sqrt(a))
