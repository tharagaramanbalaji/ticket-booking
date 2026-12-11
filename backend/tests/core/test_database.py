from contextlib import contextmanager

from sqlalchemy import text

from app.core import database

# FastAPI runs get_session like this for each request.
request_session = contextmanager(database.get_session)


def test_sessions_use_the_configured_database(test_database):
    with request_session() as session:
        assert session.scalar(text("SELECT current_database()")) == test_database


def test_the_connection_is_released_after_the_request(test_database):
    with request_session() as session:
        session.execute(text("SELECT 1"))
        assert database.engine.pool.checkedout() == 1

    assert database.engine.pool.checkedout() == 0
