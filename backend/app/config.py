from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "SENTINEL API"
    database_url: str = "postgresql+psycopg://sentinel:sentinel_dev_password@localhost:5432/sentinel"
    redis_url: str = "redis://localhost:6379/0"
    cors_origins: str = "http://localhost:3000,https://kevinantonakhil-coder.github.io"

    class Config:
        env_file = ".env"


settings = Settings()
