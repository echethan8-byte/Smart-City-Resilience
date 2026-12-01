from fastapi import APIRouter, Depends, File, UploadFile

from app.core.config import settings
from app.core.security import require_admin
from app.services import city_service as cs, satellite_service as sat
from app.utils.file_handler import save_boundary_upload

router = APIRouter(prefix="/cities", tags=["Cities"])


@router.get("")
def list_cities():
    return [cs.city_summary(c) for c in cs.list_cities()]


@router.get("/{city_id}")
def city_detail(city_id: str):
    c = cs.get_city(city_id)
    out = cs.city_summary(c)
    if c.has_boundary:
        out["data"] = sat.coverage(c.id)
    return out


@router.get("/{city_id}/boundary")
def boundary(city_id: str, simplify: float = 0.0005):
    return cs.boundary_geojson(cs.get_ready_city(city_id), simplify)


@router.post("/{city_id}/boundary", dependencies=[Depends(require_admin)])
async def upload_boundary(city_id: str, file: UploadFile = File(...)):
    """Upload a boundary (.zip shapefile or .geojson), e.g. for Pune."""
    c = cs.get_city(city_id)
    saved = save_boundary_upload(file.filename, await file.read(), settings.boundaries_dir / c.id)
    cs.reload_cities()
    return {"city": c.id, "saved": saved, **cs.city_summary(cs.get_city(c.id))}
