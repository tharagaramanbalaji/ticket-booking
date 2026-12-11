import pytest
from pydantic import ValidationError

from app.core.config import Settings


@pytest.fixture
def env_file(tmp_path, monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    return tmp_path / ".env"


def test_settings_are_read_from_the_env_file(env_file):
    env_file.write_text("DATABASE_URL=postgresql+psycopg://localhost/example\n")

    settings = Settings(_env_file=env_file)

    assert settings.database_url == "postgresql+psycopg://localhost/example"


def test_environment_variables_override_the_env_file(env_file, monkeypatch):
    env_file.write_text("DATABASE_URL=postgresql+psycopg://localhost/from_file\n")
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://localhost/from_environment")

    settings = Settings(_env_file=env_file)

    assert settings.database_url == "postgresql+psycopg://localhost/from_environment"


def test_a_missing_setting_is_named_without_revealing_other_values(env_file):
    env_file.write_text("POSTGRES_PASSWORD=s3cret\n")

    with pytest.raises(ValidationError) as error:
        Settings(_env_file=env_file)

    assert "database_url" in str(error.value)
    assert "s3cret" not in str(error.value)
