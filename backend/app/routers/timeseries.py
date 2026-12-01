from fastapi import APIRouter, Query

from app.services import city_service as cs, timeseries_service as ts
from app.utils.validators import INDEX_NAMES, check_index, check_year

router = APIRouter(prefix="/timeseries", tags=["Time series"])


@router.get("/{city_id}/annual")
def annual(city_id: str, variables: list[str] = Query(default=list(INDEX_NAMES))):
    cs.get_ready_city(city_id)
    return {"city": city_id, "series": ts.annual(city_id, [check_index(v) for v in variables])}


@router.get("/{city_id}/trend")
def trend(city_id: str, variable: str = "lst"):
    cs.get_ready_city(city_id)
    return ts.trend(city_id, check_index(variable))


@router.get("/{city_id}/change")
def change(city_id: str, year_from: int, year_to: int):
    cs.get_ready_city(city_id)
    return ts.change_detection(city_id, check_year(year_from), check_year(year_to))


@router.get("/{city_id}/forecast")
def forecast(city_id: str, variable: str = "lst", horizon: int = Query(5, ge=1, le=15)):
    cs.get_ready_city(city_id)
    return ts.forecast(city_id, check_index(variable), horizon)
