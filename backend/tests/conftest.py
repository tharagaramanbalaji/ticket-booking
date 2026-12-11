import os
from datetime import UTC, datetime, timedelta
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
os.environ["JWT_SECRET_KEY"] = "a-key-that-is-only-used-by-the-tests"
os.environ["ACCESS_TOKEN_EXPIRE_MINUTES"] = "30"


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
def create_user(session):
    """Create accounts that registration cannot, such as admins and inactive users."""
    from app.auth.models import User, UserRole
    from app.core.security import hash_password

    def create(email="asha@example.com", role=UserRole.CUSTOMER, is_active=True):
        user = User(
            name="Asha Rao",
            email=email,
            password_hash=hash_password("correct horse battery"),
            role=role,
            is_active=is_active,
        )
        session.add(user)
        session.commit()
        return user

    return create


@pytest.fixture
def auth_headers(create_user):
    """Headers of a new signed-in user with the given role."""
    from app.core.security import create_access_token

    def create(role):
        user = create_user(email=f"{role}@example.com", role=role)
        return {"Authorization": f"Bearer {create_access_token(user.id)}"}

    return create


@pytest.fixture
def add_event(session):
    """Store an event directly, including states the API would refuse to create."""
    from app.events.models import Event

    def add(**changes):
        values = {
            "event_code": "CHN-01",
            "name": "Chennai Music Night",
            "venue": "Music Academy",
            "category": "concert",
            "start_at": datetime.now(UTC) + timedelta(days=30),
            "timezone": "Asia/Kolkata",
            "ticket_price": 499,
            "total_seats": 10,
            "available_seats": 10,
        }
        event = Event(**values | changes)
        session.add(event)
        session.commit()
        return event

    return add


@pytest.fixture
def client(session):
    """Requests use their own sessions, as in production, so their commits are real."""
    from app.main import app

    with TestClient(app) as test_client:
        yield test_client
