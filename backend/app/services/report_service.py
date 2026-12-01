"""Report generation (JSON / CSV / self-contained HTML)."""
import html
import json
import uuid
from datetime import datetime, timezone

import pandas as pd
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.models import ReportRecord, User
from app.services import (city_service, satellite_service as sat, spatial_service, timeseries_service,
                          vulnerability_service, index_service)
from app.services.dashboard_service import insights


def build_summary(city_id: str, year: int) -> dict:
    c = city_service.get_ready_city(city_id)
    df = sat.get_features(city_id)
    first = int(df.year.min())
    return {"generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "city": city_service.city_summary(c), "year": year, "data_source": sat.data_source(city_id),
            "indices": index_service.summary(df, year)["indices"],
            "trends": {v: timeseries_service.trend(city_id, v) for v in ("lst", "ndvi", "suhi")},
            "green_space": spatial_service.green_space(city_id, [year])["series"],
            "lulc": spatial_service.lulc_distribution(city_id, year),
            "urban_heat": spatial_service.urban_heat(city_id, year, top=10),
            "vulnerability": vulnerability_service.summary(city_id, year),
            "change_since_start": timeseries_service.change_detection(city_id, first, year) if year > first else None,
            "insights": insights(city_id, year)}


def _html(s: dict) -> str:
    e = html.escape
    rows = "".join(f"<tr><td>{e(k.upper())}</td><td>{v['mean']}</td><td>{v['p10']}</td><td>{v['p90']}</td></tr>"
                   for k, v in s["indices"].items())
    ins = "".join(f"<li><b>{e(i['severity'].upper())}</b> – {e(i['message'])}</li>" for i in s["insights"])
    hot = "".join(f"<tr><td>{h['cell_id']}</td><td>{h['lat']}</td><td>{h['lon']}</td><td>{h['lst']}</td></tr>"
                  for h in s["urban_heat"]["hottest_cells"])
    warn = ("<p style='background:#fff3cd;padding:8px'><b>Synthetic demo data</b> – not satellite observations.</p>"
            if s["data_source"] == "synthetic_demo" else "")
    return f"""<!doctype html><meta charset=utf-8><title>{e(s['city']['name'])} resilience report {s['year']}</title>
<style>body{{font-family:system-ui;max-width:860px;margin:2rem auto;padding:0 1rem}}table{{border-collapse:collapse}}
td,th{{border:1px solid #ccc;padding:4px 10px;text-align:left}}</style>
<h1>{e(s['city']['name'])} – Urban Heat Resilience Report {s['year']}</h1><p>Generated {s['generated_at']}</p>{warn}
<h2>Key insights</h2><ul>{ins}</ul>
<h2>Index summary</h2><table><tr><th>Index</th><th>Mean</th><th>P10</th><th>P90</th></tr>{rows}</table>
<h2>Vulnerability</h2><p>High or very high: {s['vulnerability']['high_or_very_high_pct']}% of cells (relative quintiles).</p>
<h2>Hottest cells</h2><table><tr><th>Cell</th><th>Lat</th><th>Lon</th><th>LST °C</th></tr>{hot}</table>"""


def build_all_years_summary(city_id: str) -> dict:
    c = city_service.get_ready_city(city_id)
    df = sat.get_features(city_id)
    years = sorted(int(y) for y in df.year.unique())
    latest = years[-1]
    annual = []
    for y in years:
        ix = index_service.summary(df, y)["indices"]
        v = vulnerability_service.summary(city_id, y)
        gs = spatial_service.green_space(city_id, [y])["series"][0]
        annual.append({
            "year": y,
            "mean_lst_c": ix["lst"]["mean"],
            "mean_ndvi": ix["ndvi"]["mean"],
            "mean_ndbi": ix["ndbi"]["mean"],
            "mean_suhi_c": ix["suhi"]["mean"],
            "green_cover_pct": gs["green_cover_pct"],
            "high_vulnerability_pct": v["high_or_very_high_pct"],
        })
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "city": city_service.city_summary(c),
        "year": "all",
        "years": years,
        "data_source": sat.data_source(city_id),
        "trends": {v: timeseries_service.trend(city_id, v) for v in ("lst", "ndvi", "suhi")},
        "annual_summary": annual,
        "change_overall": timeseries_service.change_detection(city_id, years[0], latest) if len(years) > 1 else None,
        "insights": insights(city_id, latest),
    }


def _html_all_years(s: dict) -> str:
    e = html.escape
    rows = "".join(
        f"<tr><td>{r['year']}</td><td>{r['mean_lst_c']}</td><td>{r['mean_ndvi']}</td><td>{r['mean_ndbi']}</td><td>{r['mean_suhi_c']}</td><td>{r['green_cover_pct']}%</td><td>{r['high_vulnerability_pct']}%</td></tr>"
        for r in s["annual_summary"]
    )
    ins = "".join(f"<li><b>{e(i['severity'].upper())}</b> – {e(i['message'])}</li>" for i in s["insights"])
    warn = ("<p style='background:#fff3cd;padding:8px'><b>Synthetic demo data</b> – not satellite observations.</p>"
            if s["data_source"] == "synthetic_demo" else "")
    return f"""<!doctype html><meta charset=utf-8><title>{e(s['city']['name'])} resilience report ({s['years'][0]}–{s['years'][-1]})</title>
<style>body{{font-family:system-ui;max-width:920px;margin:2rem auto;padding:0 1rem}}table{{border-collapse:collapse;width:100%}}
td,th{{border:1px solid #ccc;padding:5px 10px;text-align:left}}</style>
<h1>{e(s['city']['name'])} – All-Years Urban Heat Resilience Report ({s['years'][0]}–{s['years'][-1]})</h1><p>Generated {s['generated_at']}</p>{warn}
<h2>Key insights (latest year)</h2><ul>{ins}</ul>
<h2>Annual summary ({s['years'][0]}–{s['years'][-1]})</h2>
<table><tr><th>Year</th><th>Mean LST °C</th><th>Mean NDVI</th><th>Mean NDBI</th><th>Mean SUHI °C</th><th>Green Cover %</th><th>High Vuln. %</th></tr>{rows}</table>"""


def generate(db: Session, user: User, city_id: str, year: int, fmt: str) -> ReportRecord:
    rid = uuid.uuid4().hex[:12]
    settings.reports_dir.mkdir(parents=True, exist_ok=True)
    yr_tag = "all" if year == 0 else str(year)
    path = settings.reports_dir / f"{city_id}_{yr_tag}_{rid}.{fmt}"
    if fmt == "csv":
        from app.services.vulnerability_service import compute
        if year == 0:
            years = sorted(int(y) for y in sat.get_features(city_id).year.unique())
            frames = [compute(city_id, y).drop(columns=["_rural"], errors="ignore") for y in years]
            pd.concat(frames, ignore_index=True).to_csv(path, index=False)
        else:
            compute(city_id, year).drop(columns=["_rural"], errors="ignore").to_csv(path, index=False)
    else:
        if year == 0:
            s = build_all_years_summary(city_id)
            path.write_text(json.dumps(s, indent=2, default=str) if fmt == "json" else _html_all_years(s), encoding="utf-8")
        else:
            s = build_summary(city_id, year)
            path.write_text(json.dumps(s, indent=2, default=str) if fmt == "json" else _html(s), encoding="utf-8")
    rec = ReportRecord(id=rid, user_id=user.id, city=city_id, year=year, format=fmt, path=str(path))
    db.add(rec)
    db.commit()
    return rec
