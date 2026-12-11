import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated
from zoneinfo import available_timezones

from pydantic import AfterValidator, Field

from app.core.schemas import RequestModel, RequiredText, ResponseModel, UtcDatetime

# Both limits are the largest values their database columns can store.
MAX_SEATS = 2_147_483_647
PRICE_DIGITS = {"max_digits": 10, "decimal_places": 2}

_TIMEZONES = available_timezones()


def _check_timezone(name: str) -> str:
    if name not in _TIMEZONES:
        raise ValueError("Use an IANA timezone name, such as Asia/Kolkata")
    return name


# Uppercased so that the same code in different letter cases counts as a duplicate.
EventCode = Annotated[RequiredText, AfterValidator(str.upper), Field(max_length=50)]


class EventRequest(RequestModel):
    event_code: EventCode
    name: Annotated[RequiredText, Field(max_length=200)]
    description: Annotated[RequiredText, Field(max_length=5000)] | None = None
    venue: Annotated[RequiredText, Field(max_length=200)]
    category: Annotated[RequiredText, Field(max_length=50)]
    start_at: UtcDatetime
    timezone: Annotated[str, AfterValidator(_check_timezone)]
    ticket_price: Annotated[Decimal, Field(ge=0, **PRICE_DIGITS)]
    # Strict, so that 1.0, "10" and true are not quietly turned into numbers of seats.
    total_seats: Annotated[int, Field(strict=True, ge=0, le=MAX_SEATS)]


class AddSeatsRequest(RequestModel):
    seats: Annotated[int, Field(strict=True, ge=1, le=MAX_SEATS)]


class EventResponse(ResponseModel):
    id: uuid.UUID
    event_code: str
    name: str
    description: str | None
    venue: str
    category: str
    start_at: datetime
    timezone: str
    ticket_price: Decimal
    total_seats: int
    available_seats: int
    archived_at: datetime | None
    created_at: datetime
    updated_at: datetime
