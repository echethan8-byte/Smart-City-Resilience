from fastapi import APIRouter

from app.services import city_service as cs, index_service as ix, satellite_service as sat, timeseries_service as ts
from app.utils.validators import check_index, check_year

router = APIRouter(prefix="/indices", tags=["Indices"])


@router.get("/definitions")
def definitions():
    return ix.INDEX_DEFS


@router.get("/{city_id}")
def summary(city_id: str, year: int | None = None):
    cs.get_ready_city(city_id)
    return {"data_source": sat.data_source(city_id), **ix.summary(sat.get_features(city_id), check_year(year))}


@router.get("/{city_id}/{index}/series")
def series(city_id: str, index: str):
    cs.get_ready_city(city_id)
    index = check_index(index)
    return {"city": city_id, "index": index, "series": ts.annual(city_id, [index])}
