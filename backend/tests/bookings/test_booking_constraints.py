from datetime import UTC, datetime

import pytest
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError

from app.auth.models import User
from app.bookings.models import Booking, BookingStatus
from app.events.models import Event


@pytest.fixture
def add_booking(session, create_user, add_event):
    """Insert a booking directly, so the database is the only thing checking it."""
    user = create_user()
    event = add_event()

    def add(**changes):
        values = {
            "user_id": user.id,
            "event_id": event.id,
            "tickets": 2,
            "unit_price_at_booking": 499,
            "total_price": 998,
            "status": BookingStatus.CONFIRMED,
        }
        booking = Booking(**values | changes)
        session.add(booking)
        session.flush()
        return booking

    return add


def test_a_valid_booking_is_stored(add_booking):
    booking = add_booking()

    assert booking.booked_at is not None


@pytest.mark.parametrize(
    "broken_values",
    [
        {"tickets": 0, "total_price": 0},
        {"unit_price_at_booking": -1, "total_price": -2},
        {"total_price": 999},
        {"cancelled_at": datetime.now(UTC)},
        {"status": BookingStatus.CANCELLED},
    ],
)
def test_the_database_refuses_impossible_bookings(add_booking, broken_values):
    with pytest.raises(IntegrityError, match="ck_bookings_"):
        add_booking(**broken_values)


def test_a_cancelled_booking_records_when_it_was_cancelled(add_booking):
    booking = add_booking(status=BookingStatus.CANCELLED, cancelled_at=datetime.now(UTC))

    assert booking.cancelled_at is not None


@pytest.mark.parametrize("parent", [User, Event])
def test_booked_users_and_events_cannot_be_deleted(add_booking, session, parent):
    add_booking()

    with pytest.raises(IntegrityError, match="fk_bookings_"):
        session.execute(delete(parent))
