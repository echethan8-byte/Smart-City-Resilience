"""Export per-cell Landsat features from Google Earth Engine -> data/features/<city>_features.csv
Usage: python scripts/download_data.py --city delhi   (needs `pip install earthengine-api` + `earthengine authenticate`)"""
import argparse, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.services import gee_service  # noqa: E402

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--city", required=True)
    gee_service.export_city_features(ap.parse_args().city)
