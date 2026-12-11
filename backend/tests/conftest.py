import os
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import create_engine, make_url, text

from app.core.config import ENV_FILE


class _TestSettings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore", hide_input_in_errors=True)

    test_database_url: str


TEST_DATABASE_URL = make_url(_TestSettings().test_database_url)

if not (TEST_DATABASE_URL.database or "").endswith("_test"):
    pytest.exit("TEST_DATABASE_URL must name a database ending in _test.", returncode=1)

# Set before the app is imported, so no test can reach the development database.
os.environ["DATABASE_URL"] = TEST_DATABASE_URL.render_as_string(hide_password=False)


@pytest.fixture(scope="session")
def alembic_config():
    return Config(Path(__file__).parents[1] / "alembic.ini")


@pytest.fixture(scope="session")
def test_database(alembic_config):
    """Create the test database on first use and bring its schema up to date."""
    name = TEST_DATABASE_URL.database
    # CREATE DATABASE cannot run inside a transaction.
    server = create_engine(TEST_DATABASE_URL.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with server.connect() as connection:
        query = text("SELECT 1 FROM pg_database WHERE datname = :name")
        if connection.scalar(query, {"name": name}) is None:
            quoted_name = server.dialect.identifier_preparer.quote(name)
            connection.execute(text(f"CREATE DATABASE {quoted_name}"))
    server.dispose()
    command.upgrade(alembic_config, "head")
    return name


@pytest.fixture
def session(test_database):
    """A session for arranging and checking data. All rows are deleted after the test."""
    from app.core.database import Base, SessionLocal

    with SessionLocal() as test_session:
        yield test_session

        test_session.rollback()
        # Children are deleted before the parents they refer to.
        for table in reversed(Base.metadata.sorted_tables):
            test_session.execute(table.delete())
        test_session.commit()


@pytest.fixture
def client(session):
    """Requests use their own sessions, as in production, so their commits are real."""
    from app.main import app

    with TestClient(app) as test_client:
        yield test_client
