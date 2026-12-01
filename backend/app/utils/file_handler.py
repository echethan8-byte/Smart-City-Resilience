"""Safe handling of uploaded boundary files."""
import io
import json
import zipfile
from pathlib import Path

from fastapi import HTTPException

MAX_UPLOAD_BYTES = 50 * 1024 * 1024
SHP_PARTS = {".shp", ".shx", ".dbf", ".prj", ".cpg", ".sbn", ".sbx"}


def save_boundary_upload(filename: str, data: bytes, dest: Path) -> list[str]:
    """Store an uploaded boundary (.zip shapefile, .geojson or .json) in `dest`.

    Returns the saved file names. Existing boundary files are replaced.
    """
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "File too large (max 50 MB)")
    name = (filename or "").lower()
    dest.mkdir(parents=True, exist_ok=True)
    for old in list(dest.glob("*.shp")) + list(dest.glob("*.geojson")):
        for sib in dest.glob(old.stem + ".*"):
            sib.unlink()

    saved: list[str] = []
    if name.endswith(".zip"):
        try:
            zf = zipfile.ZipFile(io.BytesIO(data))
        except zipfile.BadZipFile:
            raise HTTPException(422, "Not a valid zip file")
        for info in zf.infolist():
            base = Path(info.filename).name          # drop any directory part (zip-slip safe)
            if info.is_dir() or Path(base).suffix.lower() not in SHP_PARTS:
                continue
            if info.file_size > MAX_UPLOAD_BYTES:
                raise HTTPException(413, "Zip member too large")
            (dest / base).write_bytes(zf.read(info))
            saved.append(base)
        if not any(s.lower().endswith(".shp") for s in saved):
            raise HTTPException(422, "Zip must contain a .shp file (plus .shx/.dbf/.prj)")
    elif name.endswith((".geojson", ".json")):
        try:
            gj = json.loads(data)
        except ValueError:
            raise HTTPException(422, "Invalid GeoJSON")
        if gj.get("type") not in {"FeatureCollection", "Feature", "Polygon", "MultiPolygon"}:
            raise HTTPException(422, "GeoJSON must contain polygon geometry")
        (dest / "boundary.geojson").write_bytes(data)
        saved.append("boundary.geojson")
    else:
        raise HTTPException(422, "Upload a .zip (shapefile) or .geojson file")
    return saved
