import time
from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import text


@pytest.fixture
def send_during_change(session):
    """Send a request while another transaction is part-way through changing the event."""

    def send(request, event, **changes):
        for field, value in changes.items():
            setattr(event, field, value)
        session.flush()

        with ThreadPoolExecutor(1) as pool:
            response = pool.submit(request)
            try:
                deadline = time.monotonic() + 5
                while not session.scalar(text("SELECT count(*) FROM pg_locks WHERE NOT granted")):
                    assert time.monotonic() < deadline, "the request never waited for the change"
                    time.sleep(0.01)
            finally:
                session.commit()
            return response.result()

    return send
