from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.connection import get_db
from app.database.models import ReportRecord, User
from app.database.schemas import ReportOut, ReportRequest
from app.services import city_service as cs, report_service as rs
from app.utils.validators import check_year

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.post("", response_model=ReportOut, status_code=201)
def create(body: ReportRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    cs.get_ready_city(body.city)
    yr = 0 if (body.year is None or body.year == 0) else check_year(body.year)
    return rs.generate(db, user, body.city, yr, body.format)


@router.get("", response_model=list[ReportOut])
def list_(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    q = db.query(ReportRecord)
    if user.role != "admin":
        q = q.filter(ReportRecord.user_id == user.id)
    return q.order_by(ReportRecord.created_at.desc()).all()


@router.get("/{rid}/download")
def download(rid: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    r = db.get(ReportRecord, rid)
    if not r or (user.role != "admin" and r.user_id != user.id):
        raise HTTPException(404, "Report not found")
    if not Path(r.path).exists():
        raise HTTPException(404, "Report file missing on disk")
    yr_label = "all_years" if r.year == 0 else str(r.year)
    return FileResponse(r.path, filename=f"{r.city}_{yr_label}_report.{r.format}")
