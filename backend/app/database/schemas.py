from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=64, pattern=r"^[A-Za-z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=128)
    email: str | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int | None = None
    username: str
    email: str | None = None
    role: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class GoogleLoginRequest(BaseModel):
    credential: str = Field(min_length=1)


class ReportRequest(BaseModel):
    city: str
    year: int | None = None
    format: Literal["json", "csv", "html"] = "html"


class ReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    city: str
    year: int
    format: str
    created_at: datetime


class TrainRequest(BaseModel):
    city: str
    model: Literal["random_forest", "xgboost"] = "random_forest"


class PredictRequest(BaseModel):
    city: str
    model: Literal["random_forest", "xgboost"] = "random_forest"
    ndvi: float = Field(ge=-1, le=1)
    ndbi: float = Field(ge=-1, le=1)
    ndwi: float = Field(ge=-1, le=1)


class ScenarioRequest(BaseModel):
    city: str
    model: Literal["random_forest", "xgboost"] = "random_forest"
    year: int | None = None
    ndvi_delta: float = Field(default=0.05, ge=-0.5, le=0.5)
    ndbi_delta: float = Field(default=0.0, ge=-0.5, le=0.5)
    ndwi_delta: float = Field(default=0.0, ge=-0.5, le=0.5)
