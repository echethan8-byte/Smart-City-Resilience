from fastapi import APIRouter, Depends, Query

from app.core.security import get_current_user
from app.database.schemas import PredictRequest, ScenarioRequest, TrainRequest
from app.services import city_service as cs, ml_service as ml
from app.utils.validators import check_year

router = APIRouter(prefix="/ml", tags=["AI / ML models"])


@router.get("/models")
def models():
    return ml.available_models()


@router.post("/train", dependencies=[Depends(get_current_user)])
def train(body: TrainRequest):
    cs.get_ready_city(body.city)
    return ml.train(body.city, body.model)


@router.get("/{city_id}/performance")
def performance(city_id: str, model: str = "random_forest"):
    cs.get_ready_city(city_id)
    return ml.info(city_id, model)


@router.post("/predict")
def predict(body: PredictRequest):
    cs.get_ready_city(body.city)
    return ml.predict(body.city, body.model, body.ndvi, body.ndbi, body.ndwi)


@router.post("/scenario")
def scenario(body: ScenarioRequest):
    cs.get_ready_city(body.city)
    return ml.scenario(body.city, body.model, check_year(body.year), body.ndvi_delta, body.ndbi_delta, body.ndwi_delta)


@router.get("/{city_id}/clusters")
def clusters(city_id: str, year: int | None = None, k: int = Query(4, ge=2, le=8)):
    cs.get_ready_city(city_id)
    return ml.cluster(city_id, check_year(year), k)


@router.get("/{city_id}/forecast")
def forecast(city_id: str, years_ahead: int = Query(3, ge=1, le=5)):
    cs.get_ready_city(city_id)
    return ml.forecast(city_id, years_ahead)
