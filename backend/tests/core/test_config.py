import pytest
from pydantic import ValidationError

from app.core.config import Settings

JWT_LINE = f"JWT_SECRET_KEY={'k' * 32}\n"


@pytest.fixture
def env_file(tmp_path, monkeypatch):
    for name in ("DATABASE_URL", "JWT_SECRET_KEY", "ACCESS_TOKEN_EXPIRE_MINUTES", "CORS_ORIGINS"):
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


@pytest.mark.parametrize(
    ("raw_url", "expected"),
    [
        ("postgres://u:p@db.neon.tech/app", "postgresql+psycopg://u:p@db.neon.tech/app"),
        (
            "postgresql://u:p@db.neon.tech/app?sslmode=require",
            "postgresql+psycopg://u:p@db.neon.tech/app?sslmode=require",
        ),
        ("postgresql+psycopg://u:p@localhost/app", "postgresql+psycopg://u:p@localhost/app"),
    ],
)
def test_managed_postgres_urls_use_psycopg_driver(env_file, raw_url, expected):
    env_file.write_text(f"DATABASE_URL={raw_url}\n" + JWT_LINE)

    assert Settings(_env_file=env_file).database_url == expected


def test_cors_origins_are_trimmed_and_split(env_file):
    env_file.write_text(
        "DATABASE_URL=postgresql+psycopg://localhost/example\n"
        + JWT_LINE
        + "CORS_ORIGINS= https://web.vercel.app/ , http://localhost:5173 , \n"
    )

    assert Settings(_env_file=env_file).cors_origin_list == [
        "https://web.vercel.app",
        "http://localhost:5173",
    ]

