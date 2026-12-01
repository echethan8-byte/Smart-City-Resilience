import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import ROOT, settings
from app.core.logging import setup_logging
from app.core.security import get_current_user, hash_password
from app.database.connection import SessionLocal, init_db
from app.database.models import User
from app.routers import (auth, cities, dashboard, indices, ml_models, policy, reports, satellite, spatial,
                         timeseries, vulnerability)
from app.services import city_service

from fastapi import Depends

log = logging.getLogger("app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    setup_logging(settings.DEBUG)
    (settings.reports_dir).mkdir(parents=True, exist_ok=True)
    init_db()
    with SessionLocal() as db:
        if not db.query(User).filter(User.username == settings.ADMIN_USERNAME).first():
            db.add(User(username=settings.ADMIN_USERNAME, hashed_password=hash_password(settings.ADMIN_PASSWORD), role="admin"))
            db.commit()
            log.info("Seeded admin user '%s'", settings.ADMIN_USERNAME)
    if settings.SECRET_KEY.startswith("change-me") or settings.ADMIN_PASSWORD == "admin123":
        log.warning("Default SECRET_KEY / ADMIN_PASSWORD in use - set real values in .env before deploying")
    city_service.list_cities()
    yield


app = FastAPI(title=settings.APP_NAME, version=settings.APP_VERSION, lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_list, allow_methods=["*"], allow_headers=["*"])


@app.middleware("http")
async def timing(request: Request, call_next):
    t = time.perf_counter()
    resp = await call_next(request)
    resp.headers["X-Process-Time-ms"] = f"{(time.perf_counter() - t) * 1000:.1f}"
    if request.url.path.startswith("/app"):
        resp.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        resp.headers["Pragma"] = "no-cache"
        resp.headers["Expires"] = "0"
    return resp


@app.exception_handler(ValueError)
async def value_error(_, exc: ValueError):
    return JSONResponse(status_code=422, content={"detail": str(exc)})


@app.get("/health", tags=["Health"])
def health():
    return {"status": "ok", "version": settings.APP_VERSION,
            "cities": {c.id: c.has_boundary for c in city_service.list_cities()}}


@app.get("/", include_in_schema=False)
def index():
    return RedirectResponse("/app/login.html")


STEP_ROUTES = {
    1: "login.html",
    2: "overview.html",
    3: "spatial.html",
    4: "timeseries.html",
    5: "ml.html",
    6: "policy.html",
    7: "reports.html",
    8: "insights.html",
}

PAGE_SLUGS = {
    "login": "login.html",
    "overview": "overview.html",
    "spatial": "spatial.html",
    "timeseries": "timeseries.html",
    "ml": "ml.html",
    "policy": "policy.html",
    "reports": "reports.html",
    "insights": "insights.html",
    "earthengine": "earthengine.html",
}

for step_num, target_page in STEP_ROUTES.items():
    def _make_step_redirect(target):
        return lambda: RedirectResponse(f"/app/{target}", status_code=307)
    app.add_api_route(f"/app/step{step_num}", _make_step_redirect(target_page), include_in_schema=False)
    app.add_api_route(f"/step{step_num}", _make_step_redirect(target_page), include_in_schema=False)

for slug, page in PAGE_SLUGS.items():
    def _make_slug_redirect(p):
        return lambda: RedirectResponse(f"/app/{p}", status_code=307)
    app.add_api_route(f"/{slug}", _make_slug_redirect(page), include_in_schema=False)
    app.add_api_route(f"/{page}", _make_slug_redirect(page), include_in_schema=False)
    app.add_api_route(f"/app/{slug}", _make_slug_redirect(page), include_in_schema=False)

@app.get("/frontend", include_in_schema=False)
def frontend_root_redirect():
    return RedirectResponse("/app/overview.html", status_code=307)

@app.get("/frontend/{rest_path:path}", include_in_schema=False)
def frontend_legacy_redirect(rest_path: str):
    p = rest_path.lower()
    for num, target in STEP_ROUTES.items():
        if f"step_{num}" in p or f"step{num}" in p:
            return RedirectResponse(f"/app/{target}", status_code=307)
    for slug, target in PAGE_SLUGS.items():
        if slug in p:
            return RedirectResponse(f"/app/{target}", status_code=307)
    return RedirectResponse(f"/app/{rest_path}", status_code=307)


API = "/api/v1"
app.include_router(auth.router, prefix=API)
for r in (cities, satellite, indices, spatial, timeseries, ml_models, vulnerability, policy, reports, dashboard):
    app.include_router(r.router, prefix=API, dependencies=[Depends(get_current_user)])

# Web dashboard (static pages in /frontend, talk to the API above). Mounted last so it never shadows API routes.
if (ROOT / "frontend").is_dir():
    app.mount("/app", StaticFiles(directory=ROOT / "frontend", html=True), name="frontend")
    app.mount("/static", StaticFiles(directory=ROOT / "frontend", html=True), name="static")
