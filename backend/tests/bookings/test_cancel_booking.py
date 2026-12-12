import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select, text

from app.auth.models import UserRole
from app.bookings.models import BookingStatus
from app.events.models import Event


def cancel(client, booking_id, headers):
    return client.post(f"/api/bookings/{booking_id}/cancel", headers=headers)


def state_of(booking, event, session):
    session.refresh(booking)
    session.refresh(event)
    return booking.status, event.available_seats


@pytest.fixture
def booked(signed_in, add_event, store_booking):
    """Asha's booking of 3 tickets, for an event with 10 seats of which 7 are left."""

    def create(**event_changes):
        user, headers = signed_in("asha@example.com")
        event = add_event(total_seats=10, available_seats=10, **event_changes)
        booking = store_booking(user, event, tickets=3)
        return booking, event, headers

    return create


def test_the_owner_cancels_a_booking(client, booked, session):
    booking, event, headers = booked()

    response = cancel(client, booking.id, headers)

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == str(booking.id)
    assert body["status"] == "cancelled"
    assert body["cancelled_at"] is not None
    assert body["tickets"] == 3
    assert body["event"]["id"] == str(event.id)
    assert state_of(booking, event, session) == (BookingStatus.CANCELLED, 10)
    assert booking.cancelled_at is not None


def test_only_the_booked_seats_are_restored(client, booked, signed_in, store_booking, session):
    booking, event, headers = booked()
    ravi, _ = signed_in("ravi@example.com")
    store_booking(ravi, event, tickets=5)

    cancel(client, booking.id, headers)

    assert state_of(booking, event, session) == (BookingStatus.CANCELLED, 5)


def test_bookings_for_archived_events_can_be_cancelled_before_the_start(client, booked, session):
    booking, event, headers = booked(archived_at=datetime.now(UTC))

    response = cancel(client, booking.id, headers)

    assert response.status_code == 200
    assert state_of(booking, event, session) == (BookingStatus.CANCELLED, 10)


@pytest.mark.parametrize("role", [UserRole.CUSTOMER, UserRole.ADMIN])
def test_nobody_else_can_cancel_the_booking(client, booked, signed_in, session, role):
    booking, event, _ = booked()
    _, other_headers = signed_in("other@example.com", role=role)

    response = cancel(client, booking.id, other_headers)

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "BOOKING_NOT_OWNED"
    assert state_of(booking, event, session) == (BookingStatus.CONFIRMED, 7)


def test_cancelling_needs_a_login(client, booked, session):
    booking, event, _ = booked()

    response = client.post(f"/api/bookings/{booking.id}/cancel")

    assert response.status_code == 401
    assert state_of(booking, event, session) == (BookingStatus.CONFIRMED, 7)


def test_unknown_bookings_are_not_found(client, signed_in):
    _, headers = signed_in()

    response = cancel(client, uuid.uuid4(), headers)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "BOOKING_NOT_FOUND"


def test_a_booking_cannot_be_cancelled_twice(client, booked, session):
    booking, event, headers = booked()
    cancel(client, booking.id, headers)

    response = cancel(client, booking.id, headers)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "BOOKING_ALREADY_CANCELLED"
    assert state_of(booking, event, session) == (BookingStatus.CANCELLED, 10)


def test_bookings_cannot_be_cancelled_after_the_event_starts(client, booked, session):
    booking, event, headers = booked(start_at=datetime.now(UTC) - timedelta(minutes=1))

    response = cancel(client, booking.id, headers)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_ALREADY_STARTED"
    assert state_of(booking, event, session) == (BookingStatus.CONFIRMED, 7)


def test_bookings_cannot_be_cancelled_at_the_start_time(client, booked, session, monkeypatch):
    start = datetime.now(UTC) + timedelta(days=1)
    booking, event, headers = booked(start_at=start)
    monkeypatch.setattr("app.events.service.datetime", _FrozenClock(start))

    response = cancel(client, booking.id, headers)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_ALREADY_STARTED"


def test_two_cancellations_at_once_restore_the_seats_once(
    client, booked, signed_in, store_booking, session
):
    booking, event, headers = booked()
    ravi, _ = signed_in("ravi@example.com")
    store_booking(ravi, event, tickets=5)
    url = f"/api/bookings/{booking.id}/cancel"

    # Holding the event row makes both requests arrive before either can finish.
    session.execute(select(Event).where(Event.id == event.id).with_for_update())
    with ThreadPoolExecutor(2) as pool:
        futures = [pool.submit(client.post, url, headers=headers) for _ in range(2)]
        try:
            deadline = time.monotonic() + 5
            while time.monotonic() < deadline and not all(f.done() for f in futures):
                if session.scalar(text("SELECT count(*) FROM pg_locks WHERE NOT granted")) >= 2:
                    break
                time.sleep(0.01)
        finally:
            session.commit()
        responses = [future.result() for future in futures]

    assert sorted(response.status_code for response in responses) == [200, 409]
    refused = next(response for response in responses if response.status_code == 409)
    assert refused.json()["error"]["code"] == "BOOKING_ALREADY_CANCELLED"
    assert state_of(booking, event, session) == (BookingStatus.CANCELLED, 5)


class _FrozenClock:
    """Stands in for datetime, so that "now" is exactly the given moment."""

    def __init__(self, moment):
        self._moment = moment

    def now(self, tz=None):
        return self._moment
