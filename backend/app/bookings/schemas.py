import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import Field

from app.bookings.models import BookingStatus
from app.core.schemas import RequestModel, ResponseModel
from app.events.schemas import MAX_SEATS


class BookTicketsRequest(RequestModel):
    # Strict, so that 1.5, "2" and true are refused instead of turned into a ticket count.
    tickets: Annotated[int, Field(strict=True, ge=1, le=MAX_SEATS)]
    section_id: uuid.UUID | None = None


class BookingEventSummary(ResponseModel):
    """Enough to show a booking even after its event has been archived or has started."""

    id: uuid.UUID
    name: str
    venue: str
    start_at: datetime
    timezone: str
    archived_at: datetime | None


class BookingResponse(ResponseModel):
    id: uuid.UUID
    event: BookingEventSummary
    section_id: uuid.UUID | None = None
    section_name: str | None = None
    tickets: int
    unit_price_at_booking: Decimal
    total_price: Decimal
    status: BookingStatus
    booked_at: datetime
    cancelled_at: datetime | None
