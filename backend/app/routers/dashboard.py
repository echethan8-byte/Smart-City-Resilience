from fastapi import APIRouter

from app.services import city_service as cs, dashboard_service as ds
from app.utils.validators import check_year

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/compare")
def compare(year: int | None = None):
    return ds.compare(check_year(year))


@router.get("/{city_id}/overview")
def overview(city_id: str, year: int | None = None):
    cs.get_ready_city(city_id)
    return ds.kpis(city_id, check_year(year))


@router.get("/{city_id}/insights")
def insights(city_id: str, year: int | None = None):
    cs.get_ready_city(city_id)
    return {"city": city_id, "insights": ds.insights(city_id, check_year(year))}
