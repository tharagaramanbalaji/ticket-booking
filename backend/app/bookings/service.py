import uuid
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth.models import User
from app.bookings.models import Booking, BookingStatus
from app.core.errors import AppError
from app.core.pagination import PageParams, paginate
from app.events.models import Event, EventSection
from app.events.service import lock_event, lock_sections, require_not_started

# The largest amount a NUMERIC(10, 2) column can store.
MAX_TOTAL_PRICE = Decimal("99999999.99")


def book_tickets(
    session: Session,
    user: User,
    event_id: uuid.UUID,
    tickets: int,
    section_id: uuid.UUID | None = None,
) -> Booking:
    """Book tickets and take them from the event's (or section's) seats in one transaction.

    The event row stays locked until the commit, so two customers asking for the last
    seats are served one after the other and the second sees what the first took.
    """
    event = lock_event(session, event_id)
    require_not_started(event)
    sections = lock_sections(session, event_id)

    section: EventSection | None = None
    if sections:
        if section_id is None:
            raise AppError(400, "SECTION_REQUIRED", "Choose a ticket section.")
        section = next((s for s in sections if s.id == section_id), None)
        if section is None:
            raise AppError(404, "SECTION_NOT_FOUND", "This ticket section does not exist.")
        available = section.available_seats
        unit_price = section.ticket_price
    else:
        if section_id is not None:
            raise AppError(404, "SECTION_NOT_FOUND", "This ticket section does not exist.")
        available = event.available_seats
        unit_price = event.ticket_price

    if tickets > available:
        seats = "seat is" if available == 1 else "seats are"
        raise AppError(
            409,
            "INSUFFICIENT_SEATS",
            f"Only {available} {seats} available.",
            {"requested": tickets, "available": available},
        )

    total_price = unit_price * tickets
    if total_price > MAX_TOTAL_PRICE:
        raise AppError(
            400,
            "BOOKING_TOTAL_TOO_LARGE",
            f"A booking can cost at most {MAX_TOTAL_PRICE}. Please book fewer tickets.",
        )

    booking = Booking(
        user_id=user.id,
        event=event,
        section_id=section.id if section else None,
        section_name=section.name if section else None,
        tickets=tickets,
        unit_price_at_booking=unit_price,
        total_price=total_price,
        status=BookingStatus.CONFIRMED,
    )
    session.add(booking)
    if section is not None:
        section.available_seats -= tickets
    event.available_seats -= tickets
    session.commit()
    return booking


def cancel_booking(session: Session, user: User, booking_id: uuid.UUID) -> Booking:
    """Cancel a booking and give its seats back to the event in one transaction."""
    # A booking never moves to another event, so its event can be read without a lock.
    event_id = session.scalar(select(Booking.event_id).where(Booking.id == booking_id))
    if event_id is None:
        raise AppError(404, "BOOKING_NOT_FOUND", "This booking does not exist.")

    # Archived events are locked too: their bookings can be cancelled until the start.
    event = session.scalar(select(Event).where(Event.id == event_id).with_for_update())
    # Read only after the lock. If the same booking is cancelled twice at once, the
    # second request then sees the first one's result instead of a stale copy.
    booking = session.get(Booking, booking_id)
    if booking.user_id != user.id:
        raise AppError(403, "BOOKING_NOT_OWNED", "You can only cancel your own bookings.")
    if booking.status is BookingStatus.CANCELLED:
        raise AppError(409, "BOOKING_ALREADY_CANCELLED", "This booking is already cancelled.")
    require_not_started(event)

    if booking.section_id is not None:
        section = session.scalar(
            select(EventSection).where(EventSection.id == booking.section_id).with_for_update()
        )
        if section is not None:
            section.available_seats += booking.tickets

    booking.status = BookingStatus.CANCELLED
    booking.cancelled_at = datetime.now(UTC)
    event.available_seats += booking.tickets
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
