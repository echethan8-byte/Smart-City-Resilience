from fastapi import APIRouter

from app.services import city_service as cs, policy_service as ps

router = APIRouter(prefix="/policy", tags=["Policy interventions"])


@router.get("/interventions")
def interventions(city: str | None = None):
    return ps.load_interventions(city).to_dict("records")


@router.get("/interventions/{iid}/evaluate")
def evaluate(iid: str):
    iv = ps.get_intervention(iid)
    cs.get_ready_city(iv["city"])
    return ps.evaluate(iv)
