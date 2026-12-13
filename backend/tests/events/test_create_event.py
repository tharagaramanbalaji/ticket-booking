from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta, timezone
from decimal import Decimal
from threading import Barrier

import pytest
from sqlalchemy import func, select

from app.auth.models import UserRole
from app.events.models import Event

START_AT = (datetime.now(UTC) + timedelta(days=30)).replace(microsecond=0)

VALID_EVENT = {
    "event_code": "CHN-MUSIC-01",
    "name": "Chennai Music Night",
    "description": "An evening of live music.",
    "venue": "Music Academy, Chennai",
    "category": "concert",
    "start_at": START_AT.isoformat(),
    "timezone": "Asia/Kolkata",
    "ticket_price": "499.00",
    "total_seats": 200,
}


@pytest.fixture
def create_event(client, auth_headers):
    headers = auth_headers(UserRole.ADMIN)

    def create(**changes):
        return client.post("/api/events", json=VALID_EVENT | changes, headers=headers)

    return create


def count_events(session):
    return session.scalar(select(func.count()).select_from(Event))


def as_json(moment):
    return moment.isoformat().replace("+00:00", "Z")


def test_an_admin_can_create_an_event_with_every_seat_available(create_event, session):
    response = create_event()

    assert response.status_code == 201
    event = session.scalars(select(Event)).one()
    assert response.json() == VALID_EVENT | {
        "id": str(event.id),
        "start_at": as_json(START_AT),
        "available_seats": 200,
        "sections": [],
        "archived_at": None,
        "created_at": as_json(event.created_at),
        "updated_at": as_json(event.updated_at),
    }
    assert event.ticket_price == Decimal("499.00")
    assert (event.total_seats, event.available_seats) == (200, 200)


def test_a_customer_cannot_create_an_event(client, auth_headers, session):
    response = client.post(
        "/api/events", json=VALID_EVENT, headers=auth_headers(UserRole.CUSTOMER)
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"
    assert count_events(session) == 0


def test_creating_an_event_requires_login(client, session):
    response = client.post("/api/events", json=VALID_EVENT)

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "NOT_AUTHENTICATED"
    assert count_events(session) == 0


@pytest.mark.parametrize("event_code", ["CHN-MUSIC-01", " chn-music-01 "])
def test_an_event_code_cannot_be_used_twice(create_event, session, event_code):
    create_event()

    response = create_event(event_code=event_code)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_CODE_ALREADY_EXISTS"
    assert count_events(session) == 1


def test_an_archived_event_keeps_its_code(create_event, session):
    create_event()
    session.scalars(select(Event)).one().archived_at = datetime.now(UTC)
    session.commit()

    response = create_event()

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_CODE_ALREADY_EXISTS"


def test_simultaneous_requests_cannot_share_an_event_code(create_event, session):
    start_together = Barrier(2)

    def create_at_the_same_time(_):
        start_together.wait()
        return create_event().status_code

    with ThreadPoolExecutor(2) as pool:
        status_codes = list(pool.map(create_at_the_same_time, range(2)))

    assert sorted(status_codes) == [201, 409]
    assert count_events(session) == 1


def test_an_event_must_start_in_the_future(create_event, session):
    # The clock reads later in India, but this moment has already passed in UTC.
    india = timezone(timedelta(hours=5, minutes=30))
    one_minute_ago = datetime.now(india) - timedelta(minutes=1)

    response = create_event(start_at=one_minute_ago.isoformat())

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "EVENT_START_NOT_IN_FUTURE"
    assert count_events(session) == 0


def test_the_start_time_is_converted_to_utc(create_event):
    india = timezone(timedelta(hours=5, minutes=30))

    response = create_event(start_at=START_AT.astimezone(india).isoformat())

    assert response.json()["start_at"] == as_json(START_AT)


def test_free_events_without_a_description_are_allowed(create_event):
    response = create_event(ticket_price="0", description=None)

    assert response.status_code == 201
    assert response.json()["ticket_price"] == "0.00"
    assert response.json()["description"] is None


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("event_code", " "),
        ("event_code", "A" * 51),
        ("event_code", "ß" * 26),  # Uppercasing turns each one into two letters.
        ("name", " "),
        ("venue", ""),
        ("category", ""),
        ("start_at", "2099-01-20T19:00:00"),  # No offset, so the moment is ambiguous.
        ("start_at", "9999-12-31T23:59:59-01:00"),  # Beyond the last year Python supports in UTC.
        ("timezone", "Chennai"),
        ("ticket_price", "-0.01"),
        ("ticket_price", "10.999"),
        ("ticket_price", "100000000.00"),  # One more than the column can store.
        ("ticket_price", "NaN"),
        ("total_seats", -1),
        ("total_seats", 1.5),
        ("total_seats", "10"),
        ("total_seats", 2**31),
        ("available_seats", 5),  # Only the server sets this.
    ],
)
def test_invalid_input_is_rejected(create_event, session, field, value):
    response = create_event(**{field: value})

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert [item["field"] for item in error["details"]["fields"]] == [f"body.{field}"]
    assert count_events(session) == 0
