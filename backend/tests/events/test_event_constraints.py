from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy.exc import IntegrityError

from app.events.models import Event


@pytest.mark.parametrize(
    "broken_values",
    [{"ticket_price": -1}, {"available_seats": -1}, {"available_seats": 11}],
)
def test_the_database_refuses_impossible_prices_and_seats(session, broken_values):
    valid_values = {
        "event_code": "CHN-01",
        "name": "Chennai Music Night",
        "venue": "Music Academy",
        "category": "concert",
        "start_at": datetime.now(UTC) + timedelta(days=1),
        "timezone": "Asia/Kolkata",
        "ticket_price": 499,
        "total_seats": 10,
        "available_seats": 10,
    }
    session.add(Event(**valid_values | broken_values))

    with pytest.raises(IntegrityError, match="ck_events_"):
        session.flush()
