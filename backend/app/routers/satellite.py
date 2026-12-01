import io
from fastapi import APIRouter, File, HTTPException, UploadFile
import pandas as pd

from app.core.config import ROOT, settings
from app.services import satellite_service as sat, city_service as cs

router = APIRouter(prefix="/satellite", tags=["Satellite data"])


@router.get("/sources")
def sources():
    return sat.sources_info()


@router.get("/script")
def code_editor_script():
    script_path = ROOT / "scripts" / "code_editor_export.js"
    if not script_path.exists():
        raise HTTPException(404, "Code Editor export script not found")
    return {
        "filename": "code_editor_export.js",
        "url": "https://code.earthengine.google.com/",
        "code": script_path.read_text(encoding="utf-8"),
    }


@router.get("/{city_id}/coverage")
def coverage(city_id: str):
    cs.get_ready_city(city_id)
    return sat.coverage(city_id)


@router.post("/{city_id}/features")
async def upload_features(city_id: str, file: UploadFile = File(...)):
    """Upload Google Earth Engine exported features CSV for a city."""
    cs.get_ready_city(city_id)
    content = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(content))
    except Exception as e:
        raise HTTPException(422, f"Invalid CSV file: {e}")

    missing = [c for c in sat.REQUIRED if c not in df.columns]
    if missing:
        raise HTTPException(422, f"CSV is missing required columns: {missing}")

    dest = sat.features_path(city_id)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(content)
    cs.reload_cities()

    return {
        "status": "success",
        "city": city_id,
        "filename": file.filename,
        "rows": len(df),
        "data_source": "observed",
    }


@router.delete("/{city_id}/features")
def delete_features(city_id: str):
    """Delete uploaded features CSV to revert to synthetic demo data."""
    cs.get_ready_city(city_id)
    dest = sat.features_path(city_id)
    if dest.exists():
        dest.unlink()
        cs.reload_cities()
        return {"status": "deleted", "city": city_id, "data_source": "synthetic_demo"}
    return {"status": "not_found", "city": city_id, "data_source": "synthetic_demo"}

