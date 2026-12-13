import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Self
from zoneinfo import available_timezones

from pydantic import AfterValidator, Field, StringConstraints, model_validator

from app.core.pagination import PageParams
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


class EventSectionInput(RequestModel):
    id: uuid.UUID | None = None
    name: Annotated[RequiredText, Field(max_length=80)]
    ticket_price: Annotated[Decimal, Field(ge=0, **PRICE_DIGITS)]
    total_seats: Annotated[int, Field(strict=True, ge=0, le=MAX_SEATS)]


class EventRequest(RequestModel):
    event_code: EventCode
    name: Annotated[RequiredText, Field(max_length=200)]
    description: Annotated[RequiredText, Field(max_length=5000)] | None = None
    venue: Annotated[RequiredText, Field(max_length=200)]
    category: Annotated[RequiredText, Field(max_length=50)]
    start_at: UtcDatetime
    timezone: Annotated[str, AfterValidator(_check_timezone)]
    ticket_price: Annotated[Decimal, Field(ge=0, **PRICE_DIGITS)] | None = None
    # Strict, so that 1.0, "10" and true are not quietly turned into numbers of seats.
    total_seats: Annotated[int, Field(strict=True, ge=0, le=MAX_SEATS)] | None = None
    sections: list[EventSectionInput] | None = None

    @model_validator(mode="after")
    def check_pricing_and_sections(self) -> Self:
        if self.sections is None:
            if self.ticket_price is None or self.total_seats is None:
                raise ValueError("ticket_price and total_seats are required when sections are not set")
            return self
        if not 2 <= len(self.sections) <= 4:
            raise ValueError("Provide between 2 and 4 sections")
        seen: set[str] = set()
        for section in self.sections:
            key = section.name.lower()
            if key in seen:
                raise ValueError("Section names must be unique")
            seen.add(key)
        return self


class AddSeatsRequest(RequestModel):
    seats: Annotated[int, Field(strict=True, ge=1, le=MAX_SEATS)]
    section_id: uuid.UUID | None = None


# Blank is allowed and matches every event, so an empty search box needs no special handling.
SearchText = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=200, pattern=r"^[^\x00]*$")
]
SearchPrice = Annotated[Decimal, Field(ge=0, **PRICE_DIGITS)]


class EventSearchParams(PageParams):
    name: SearchText | None = None
    venue: SearchText | None = None
    category: SearchText | None = None
    start_date: UtcDatetime | None = None
    end_date: UtcDatetime | None = None
    min_price: SearchPrice | None = None
    max_price: SearchPrice | None = None

    @model_validator(mode="after")
    def check_ranges(self) -> Self:
        if self.start_date and self.end_date and self.start_date > self.end_date:
            raise ValueError("start_date must not be after end_date")
        if (
            self.min_price is not None
            and self.max_price is not None
            and self.min_price > self.max_price
        ):
            raise ValueError("min_price must not be above max_price")
        return self


class EventSectionResponse(ResponseModel):
    id: uuid.UUID
    name: str
    ticket_price: Decimal
    total_seats: int
    available_seats: int
    sort_order: int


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
    sections: list[EventSectionResponse] = []
    archived_at: datetime | None
    created_at: datetime
    updated_at: datetime
