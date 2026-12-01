"""Print a quick analysis summary for every city that has a boundary."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.services import city_service, dashboard_service  # noqa: E402

for c in city_service.list_cities():
    if c.has_boundary:
        print(c.id, dashboard_service.kpis(c.id, 2024))
    else:
        print(c.id, "-> boundary missing")
