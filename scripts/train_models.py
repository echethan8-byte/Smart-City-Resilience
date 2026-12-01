"""Train LST models for all cities with boundaries -> models/trained/"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.services import city_service, ml_service  # noqa: E402

for c in city_service.list_cities():
    if c.has_boundary:
        for m in ("random_forest", "xgboost"):
            print(c.id, m, ml_service.train(c.id, m)["metrics"])
