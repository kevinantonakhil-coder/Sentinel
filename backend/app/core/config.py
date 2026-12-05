from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    app_name: str = "SENTINEL Data Foundation API"
    app_version: str = "0.2.0"
    database_url: str = "postgresql+psycopg://sentinel:sentinel_dev_password@localhost:5432/sentinel"
    cors_origins: str = "http://localhost:3000"
    default_ocsf_version: str = "1.3.0"
    max_raw_event_bytes: int = 262_144  # 256 KB defensive limit per event
    max_raw_nesting_depth: int = 12

    model_config = SettingsConfigDict(
        env_file=(BACKEND_DIR / ".env", ".env"),
        extra="ignore",
    )


settings = Settings()
