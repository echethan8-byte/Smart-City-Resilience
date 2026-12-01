from fastapi import HTTPException

from app.core.config import get_config

INDEX_NAMES = ("ndvi", "ndbi", "ndwi", "lst", "suhi")


def year_range() -> tuple[int, int]:
    a = get_config()["analysis"]
    return a["start_year"], a["end_year"]


def check_year(year: int | None) -> int:
    lo, hi = year_range()
    if year is None:
        return hi
    if not lo <= year <= hi:
        raise HTTPException(422, f"year must be between {lo} and {hi}")
    return year


def check_index(name: str) -> str:
    name = name.lower()
    if name not in INDEX_NAMES:
        raise HTTPException(422, f"index must be one of {', '.join(INDEX_NAMES)}")
    return name
