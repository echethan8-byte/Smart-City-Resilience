from fastapi import APIRouter

from app.services import city_service as cs, spatial_service as sp
from app.utils.validators import check_index, check_year

router = APIRouter(prefix="/spatial", tags=["Spatial analysis"])


@router.get("/{city_id}/layer")
def layer(city_id: str, index: str = "lst", year: int | None = None):
    cs.get_ready_city(city_id)
    return sp.layer_geojson(city_id, check_year(year), check_index(index))


@router.get("/{city_id}/hotspots")
def hotspots(city_id: str, variable: str = "lst", year: int | None = None):
    cs.get_ready_city(city_id)
    return sp.hotspots_geojson(city_id, check_year(year), check_index(variable))


@router.get("/{city_id}/statistics")
def statistics(city_id: str, year: int | None = None):
    cs.get_ready_city(city_id)
    return sp.spatial_statistics(city_id, check_year(year))


@router.get("/{city_id}/green-space")
def green_space(city_id: str):
    cs.get_ready_city(city_id)
    return sp.green_space(city_id)


@router.get("/{city_id}/lulc")
def lulc(city_id: str, year: int | None = None):
    cs.get_ready_city(city_id)
    y = check_year(year)
    return {"city": city_id, "year": y, "distribution": sp.lulc_distribution(city_id, y)}


@router.get("/{city_id}/urban-heat")
def urban_heat(city_id: str, year: int | None = None, top: int = 15):
    cs.get_ready_city(city_id)
    return sp.urban_heat(city_id, check_year(year), min(max(top, 1), 100))
