from functools import lru_cache
from pathlib import Path

from pydantic import Field, PositiveInt, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# The repository root. In a container this file is absent and real environment variables are used.
ENV_FILE = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    """Application settings, read from the environment and then from .env."""

    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        extra="ignore",
        # Without this, an error about one missing setting prints every other value in .env.
        hide_input_in_errors=True,
    )

    database_url: str
    # HS256 needs a key of at least 32 characters. This also rejects the .env.example placeholder.
    jwt_secret_key: SecretStr = Field(min_length=32)
    access_token_expire_minutes: PositiveInt = 30
    cors_origins: str = ""

    @field_validator("database_url", mode="before")
    @classmethod
    def _use_psycopg_driver(cls, value: object) -> object:
        """Normalize postgres:// and postgresql:// URLs from managed providers to psycopg 3."""
        if not isinstance(value, str):
            return value
        if value.startswith("postgres://"):
            return "postgresql+psycopg://" + value.removeprefix("postgres://")
        if value.startswith("postgresql://"):
            return "postgresql+psycopg://" + value.removeprefix("postgresql://")
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        """Return trimmed, non-empty CORS origins without trailing slashes."""
        return [origin.strip().rstrip("/") for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
