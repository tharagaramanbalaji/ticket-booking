import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Query

from app.bookings import service
from app.bookings.models import Booking
from app.bookings.schemas import BookingResponse, BookTicketsRequest
from app.core.dependencies import CurrentCustomer, CurrentUser, DatabaseSession
from app.core.pagination import Page, PageParams

router = APIRouter(tags=["bookings"])


@router.post("/api/events/{event_id}/book", status_code=201, response_model=BookingResponse)
def book_tickets(
    event_id: uuid.UUID,
    data: BookTicketsRequest,
    user: CurrentCustomer,
    session: DatabaseSession,
) -> Booking:
    return service.book_tickets(session, user, event_id, data.tickets, data.section_id)


@router.get("/api/bookings/me", response_model=Page[BookingResponse])
def list_my_bookings(
    params: Annotated[PageParams, Query()], user: CurrentUser, session: DatabaseSession
) -> dict[str, Any]:
    return service.list_my_bookings(session, user, params)


@router.post("/api/bookings/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking(booking_id: uuid.UUID, user: CurrentUser, session: DatabaseSession) -> Booking:
    return service.cancel_booking(session, user, booking_id)
