"""Application settings (env vars / .env) and the analysis config (config.yaml)."""
from functools import lru_cache
from pathlib import Path

import yaml
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/app/core/config.py -> project root is 3 levels above "core"
ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    APP_NAME: str = "PRJ-20 Smart City Resilience API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False

    SECRET_KEY: str = "change-me-in-.env"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    REQUIRE_AUTH: bool = True

    ADMIN_USERNAME: str = "admin"
    ADMIN_PASSWORD: str = "admin123"   # change in .env

    DATABASE_URL: str = f"sqlite:///{ROOT / 'data' / 'smartcity.db'}"
    CORS_ORIGINS: str = "http://localhost:8501,http://localhost:3000"
    GOOGLE_CLIENT_ID: str | None = None

    # Optional Google Earth Engine access (only needed for scripts/download_data.py)
    GEE_PROJECT: str | None = None
    GEE_SERVICE_ACCOUNT: str | None = None
    GEE_KEY_FILE: str | None = None

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    # Paths
    @property
    def boundaries_dir(self) -> Path:
        return ROOT / "data" / "raw" / "city_boundaries"

    @property
    def features_dir(self) -> Path:
        return ROOT / "data" / "features"

    @property
    def models_dir(self) -> Path:
        return ROOT / "models" / "trained"

    @property
    def reports_dir(self) -> Path:
        return ROOT / "reports" / "generated"

    @property
    def interventions_csv(self) -> Path:
        return ROOT / "policy_analysis" / "intervention_database.csv"


@lru_cache
def get_settings() -> Settings:
    return Settings()


@lru_cache
def get_config() -> dict:
    with open(ROOT / "config.yaml", encoding="utf-8") as f:
        return yaml.safe_load(f)


settings = get_settings()
