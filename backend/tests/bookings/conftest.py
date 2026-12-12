import pytest

from app.auth.models import UserRole
from app.bookings.models import Booking, BookingStatus


@pytest.fixture
def store_booking(session):
    """Store a booking directly, with any status, age or event, and take its seats."""

    def store(user, event, tickets=2, **changes):
        values = {
            "user_id": user.id,
            "event_id": event.id,
            "tickets": tickets,
            "unit_price_at_booking": event.ticket_price,
            "total_price": event.ticket_price * tickets,
            "status": BookingStatus.CONFIRMED,
        }
        booking = Booking(**values | changes)
        session.add(booking)
        if booking.status is BookingStatus.CONFIRMED:
            event.available_seats -= tickets
        session.commit()
        return booking

    return store


@pytest.fixture
def signed_in(create_user):
    """A new customer and the headers that sign them in."""
    from app.core.security import create_access_token

    def create(email="asha@example.com", role=UserRole.CUSTOMER):
        user = create_user(email=email, role=role)
        return user, {"Authorization": f"Bearer {create_access_token(user.id)}"}

    return create

