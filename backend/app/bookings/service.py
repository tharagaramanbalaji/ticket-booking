import uuid
from decimal import Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth.models import User
from app.bookings.models import Booking, BookingStatus
from app.core.errors import AppError
from app.core.pagination import PageParams, paginate
from app.events.service import lock_event, require_not_started

# The largest amount a NUMERIC(10, 2) column can store.
MAX_TOTAL_PRICE = Decimal("99999999.99")


def book_tickets(session: Session, user: User, event_id: uuid.UUID, tickets: int) -> Booking:
    """Book tickets and take them from the event's seats in one transaction.

    The event row stays locked until the commit, so two customers asking for the last
    seats are served one after the other and the second sees what the first took.
    """
    event = lock_event(session, event_id)
    require_not_started(event)
    if tickets > event.available_seats:
        seats = "seat is" if event.available_seats == 1 else "seats are"
        raise AppError(
            409,
            "INSUFFICIENT_SEATS",
            f"Only {event.available_seats} {seats} available.",
            {"requested": tickets, "available": event.available_seats},
        )

    total_price = event.ticket_price * tickets
    if total_price > MAX_TOTAL_PRICE:
        raise AppError(
            400,
            "BOOKING_TOTAL_TOO_LARGE",
            f"A booking can cost at most {MAX_TOTAL_PRICE}. Please book fewer tickets.",
        )

    booking = Booking(
        user_id=user.id,
        event=event,
        tickets=tickets,
        unit_price_at_booking=event.ticket_price,
        total_price=total_price,
        status=BookingStatus.CONFIRMED,
    )
    session.add(booking)
    event.available_seats -= tickets
    session.commit()
    return booking


def list_my_bookings(session: Session, user: User, params: PageParams) -> dict[str, Any]:
    """Every booking the user made, including cancelled ones and those for past or archived events."""
    query = (
        select(Booking)
        .where(Booking.user_id == user.id)
        # The event is loaded in the same query, not once per booking.
        .options(joinedload(Booking.event))
        # The id decides between bookings made at the same moment, so pages never overlap.
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
    )
    return paginate(session, query, params)
