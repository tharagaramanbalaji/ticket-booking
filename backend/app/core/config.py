from functools import lru_cache
from pathlib import Path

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


@lru_cache
def get_settings() -> Settings:
    return Settings()
