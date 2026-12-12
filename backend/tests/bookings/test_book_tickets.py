import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select, text

from app.auth.models import User, UserRole
from app.bookings.models import Booking
from app.events.models import Event


@pytest.fixture
def customer_headers(auth_headers):
    return auth_headers(UserRole.CUSTOMER)


@pytest.fixture
def book(client, customer_headers):
    def send(event_id, tickets=2, headers=customer_headers):
        url = f"/api/events/{event_id}/book"
        return client.post(url, json={"tickets": tickets}, headers=headers)

    return send


def available_seats(event, session):
    session.refresh(event)
    return event.available_seats


def bookings_in(session):
    return session.scalars(select(Booking)).all()


def assert_nothing_changed(event, session, seats=10):
    assert available_seats(event, session) == seats
    assert bookings_in(session) == []


def test_a_customer_books_tickets(book, add_event, session):
    event = add_event(ticket_price=499, available_seats=10)

    response = book(event.id, tickets=2)

    assert response.status_code == 201
    body = response.json()
    assert body["tickets"] == 2
    assert body["unit_price_at_booking"] == "499.00"
    assert body["total_price"] == "998.00"
    assert body["status"] == "confirmed"
    assert body["booked_at"] is not None
    assert body["cancelled_at"] is None
    assert body["event"] == {
        "id": str(event.id),
        "name": "Chennai Music Night",
        "venue": "Music Academy",
        "start_at": event.start_at.isoformat().replace("+00:00", "Z"),
        "timezone": "Asia/Kolkata",
        "archived_at": None,
    }
    assert available_seats(event, session) == 8


def test_the_booking_belongs_to_the_signed_in_customer(book, add_event, session):
    event = add_event()

    response = book(event.id)

    booking = session.get(Booking, uuid.UUID(response.json()["id"]))
    assert session.get(User, booking.user_id).email == "customer@example.com"


def test_the_last_seats_can_be_booked(book, add_event, session):
    event = add_event(available_seats=2)

    response = book(event.id, tickets=2)

    assert response.status_code == 201
    assert available_seats(event, session) == 0


def test_free_events_can_be_booked(book, add_event):
    event = add_event(ticket_price=0)

    response = book(event.id, tickets=3)

    assert response.status_code == 201
    assert response.json()["total_price"] == "0.00"


def test_a_later_price_change_leaves_the_booking_unchanged(
    book, add_event, client, auth_headers, session
):
    event = add_event(ticket_price=499)
    booking_id = book(event.id, tickets=2).json()["id"]
    changes = {
        "event_code": event.event_code,
        "name": event.name,
        "venue": event.venue,
        "category": event.category,
        "start_at": event.start_at.isoformat(),
        "timezone": event.timezone,
        "ticket_price": "799.00",
        "total_seats": event.total_seats,
    }

    response = client.put(
        f"/api/events/{event.id}", json=changes, headers=auth_headers(UserRole.ADMIN)
    )

    assert response.status_code == 200
    booking = session.get(Booking, uuid.UUID(booking_id))
    assert (booking.unit_price_at_booking, booking.total_price) == (499, 998)


def test_booking_needs_a_login(client, add_event, session):
    event = add_event()

    response = client.post(f"/api/events/{event.id}/book", json={"tickets": 1})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "NOT_AUTHENTICATED"
    assert_nothing_changed(event, session)


def test_admins_cannot_book(book, add_event, auth_headers, session):
    event = add_event()

    response = book(event.id, headers=auth_headers(UserRole.ADMIN))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"
    assert_nothing_changed(event, session)


@pytest.mark.parametrize("tickets", [0, -1, 1.5, 2.0, "2", True, None])
def test_the_number_of_tickets_must_be_a_positive_integer(book, add_event, session, tickets):
    event = add_event()

    response = book(event.id, tickets=tickets)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert_nothing_changed(event, session)


@pytest.mark.parametrize("body", [{}, {"tickets": 1, "user_id": str(uuid.uuid4())}])
def test_missing_and_unknown_fields_are_rejected(client, customer_headers, add_event, session, body):
    event = add_event()

    response = client.post(f"/api/events/{event.id}/book", json=body, headers=customer_headers)

    assert response.status_code == 422
    assert_nothing_changed(event, session)


def test_unknown_events_cannot_be_booked(book):
    response = book(uuid.uuid4())

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"


def test_archived_events_cannot_be_booked(book, add_event, session):
    event = add_event(archived_at=datetime.now(UTC))

    response = book(event.id)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"
    assert_nothing_changed(event, session)


def test_started_events_cannot_be_booked(book, add_event, session):
    event = add_event(start_at=datetime.now(UTC) - timedelta(minutes=1))

    response = book(event.id)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_ALREADY_STARTED"
    assert_nothing_changed(event, session)


def test_an_event_cannot_be_booked_at_its_start_time(book, add_event, session, monkeypatch):
    start = datetime.now(UTC) + timedelta(days=1)
    event = add_event(start_at=start)
    monkeypatch.setattr("app.events.service.datetime", _FrozenClock(start))

    response = book(event.id)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_ALREADY_STARTED"


@pytest.mark.parametrize(("available", "message"), [(1, "Only 1 seat is"), (0, "Only 0 seats")])
def test_more_tickets_than_available_are_refused(book, add_event, session, available, message):
    event = add_event(available_seats=available)

    response = book(event.id, tickets=2)

    assert response.status_code == 409
    error = response.json()["error"]
    assert error["code"] == "INSUFFICIENT_SEATS"
    assert error["message"].startswith(message)
    assert error["details"] == {"requested": 2, "available": available}
    assert_nothing_changed(event, session, seats=available)


def test_a_total_too_large_to_store_is_refused(book, add_event, session):
    event = add_event(ticket_price="50000000.00")

    response = book(event.id, tickets=2)

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "BOOKING_TOTAL_TOO_LARGE"
    assert_nothing_changed(event, session)


def test_two_customers_racing_for_the_last_ticket_get_one_booking(
    client, create_user, add_event, session
):
    from app.core.security import create_access_token

    event = add_event(available_seats=1)
    url = f"/api/events/{event.id}/book"
    headers = [
        {"Authorization": f"Bearer {create_access_token(create_user(email=email).id)}"}
        for email in ("asha@example.com", "ravi@example.com")
    ]

    # Holding the event row makes both requests arrive before either can finish.
    session.execute(select(Event).where(Event.id == event.id).with_for_update())
    with ThreadPoolExecutor(2) as pool:
        futures = [pool.submit(client.post, url, json={"tickets": 1}, headers=h) for h in headers]
        try:
            deadline = time.monotonic() + 5
            while time.monotonic() < deadline and not all(f.done() for f in futures):
                if session.scalar(text("SELECT count(*) FROM pg_locks WHERE NOT granted")) >= 2:
                    break
                time.sleep(0.01)
        finally:
            session.commit()
        responses = [future.result() for future in futures]

    assert sorted(response.status_code for response in responses) == [201, 409]
    refused = next(response for response in responses if response.status_code == 409)
    assert refused.json()["error"]["code"] == "INSUFFICIENT_SEATS"
    assert available_seats(event, session) == 0
    assert session.scalar(select(func.count()).select_from(Booking)) == 1


class _FrozenClock:
    """Stands in for datetime, so that "now" is exactly the given moment."""

    def __init__(self, moment):
        self._moment = moment

    def now(self, tz=None):
        return self._moment
