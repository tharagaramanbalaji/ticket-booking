import uuid

from fastapi import APIRouter

from app.bookings import service
from app.bookings.models import Booking
from app.bookings.schemas import BookingResponse, BookTicketsRequest
from app.core.dependencies import CurrentCustomer, DatabaseSession

router = APIRouter(tags=["bookings"])


@router.post("/api/events/{event_id}/book", status_code=201, response_model=BookingResponse)
def book_tickets(
    event_id: uuid.UUID,
    data: BookTicketsRequest,
    user: CurrentCustomer,
    session: DatabaseSession,
) -> Booking:
    return service.book_tickets(session, user, event_id, data.tickets)
