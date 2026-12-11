import pytest
from pydantic import ValidationError

from app.core.config import Settings

JWT_LINE = f"JWT_SECRET_KEY={'k' * 32}\n"


@pytest.fixture
def env_file(tmp_path, monkeypatch):
    for name in ("DATABASE_URL", "JWT_SECRET_KEY", "ACCESS_TOKEN_EXPIRE_MINUTES"):
        monkeypatch.delenv(name, raising=False)
    return tmp_path / ".env"


def test_settings_are_read_from_the_env_file(env_file):
    env_file.write_text("DATABASE_URL=postgresql+psycopg://localhost/example\n" + JWT_LINE)

    settings = Settings(_env_file=env_file)

    assert settings.database_url == "postgresql+psycopg://localhost/example"


def test_environment_variables_override_the_env_file(env_file, monkeypatch):
    env_file.write_text("DATABASE_URL=postgresql+psycopg://localhost/from_file\n" + JWT_LINE)
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://localhost/from_environment")

    settings = Settings(_env_file=env_file)

    assert settings.database_url == "postgresql+psycopg://localhost/from_environment"


def test_a_missing_setting_is_named_without_revealing_other_values(env_file):
    env_file.write_text("POSTGRES_PASSWORD=s3cret\n")

    with pytest.raises(ValidationError) as error:
        Settings(_env_file=env_file)

    assert "database_url" in str(error.value)
    assert "s3cret" not in str(error.value)


def test_tokens_last_30_minutes_by_default(env_file):
    env_file.write_text("DATABASE_URL=postgresql+psycopg://localhost/example\n" + JWT_LINE)

    assert Settings(_env_file=env_file).access_token_expire_minutes == 30


def test_a_short_signing_key_is_rejected(env_file):
    env_file.write_text(
        "DATABASE_URL=postgresql+psycopg://localhost/example\nJWT_SECRET_KEY=change-me\n"
    )

    with pytest.raises(ValidationError, match="jwt_secret_key"):
        Settings(_env_file=env_file)
