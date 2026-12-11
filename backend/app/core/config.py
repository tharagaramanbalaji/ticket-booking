from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# The repository root. In a container this file is absent and real environment variables are used.
ENV_FILE = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    """Application settings, read from the environment and then from .env."""

    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore")
