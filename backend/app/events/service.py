import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import Select, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.pagination import PageParams, paginate
from app.events.models import Event
from app.events.schemas import MAX_SEATS, EventRequest, EventSearchParams


def create_event(session: Session, data: EventRequest) -> Event:
    _require_future_start(data)
    event = Event(**data.model_dump(), available_seats=data.total_seats)
    session.add(event)
    _commit_with_unique_code(session)
    return event


def list_events(session: Session, params: PageParams) -> dict[str, Any]:
    return paginate(session, _upcoming_events(), params)


def search_events(session: Session, params: EventSearchParams) -> dict[str, Any]:
    query = _upcoming_events()
    for column, text in (
        (Event.name, params.name),
        (Event.venue, params.venue),
        (Event.category, params.category),
    ):
        if text:
            # autoescape makes % and _ ordinary characters instead of wildcards.
            query = query.where(column.icontains(text, autoescape=True))
    if params.start_date is not None:
        query = query.where(Event.start_at >= params.start_date)
    if params.end_date is not None:
        query = query.where(Event.start_at <= params.end_date)
    if params.min_price is not None:
        query = query.where(Event.ticket_price >= params.min_price)
    if params.max_price is not None:
        query = query.where(Event.ticket_price <= params.max_price)
    return paginate(session, query, params)


def get_event(session: Session, event_id: uuid.UUID) -> Event:
    """Started events are included, so that their page can explain why booking is closed."""
    return _find_event(session, _visible_event(event_id))


def update_event(session: Session, event_id: uuid.UUID, data: EventRequest) -> Event:
    event = _lock_event(session, event_id)
    _require_not_started(event)
    _require_future_start(data)

    booked_seats = event.total_seats - event.available_seats
    schedule_changes = (data.start_at, data.timezone) != (event.start_at, event.timezone)
    if booked_seats and schedule_changes:
        raise AppError(
            409,
            "EVENT_SCHEDULE_LOCKED",
            "The date, time and timezone cannot change because tickets are already booked.",
        )
    if data.total_seats < booked_seats:
        raise AppError(
            409,
            "CAPACITY_BELOW_BOOKED",
            f"Total seats cannot be lower than the {booked_seats} already booked.",
            {"booked": booked_seats},
        )

    for field, value in data.model_dump().items():
        setattr(event, field, value)
    event.available_seats = data.total_seats - booked_seats
    _commit_with_unique_code(session)
    return event


def archive_event(session: Session, event_id: uuid.UUID) -> None:
    """Hide an event for good. The row stays, because bookings refer to it."""
    event = _lock_event(session, event_id)
    event.archived_at = datetime.now(UTC)
    session.commit()


def add_seats(session: Session, event_id: uuid.UUID, seats: int) -> Event:
    event = _lock_event(session, event_id)
    _require_not_started(event)
    if event.total_seats + seats > MAX_SEATS:
        raise AppError(
            400, "SEAT_LIMIT_EXCEEDED", f"An event can have at most {MAX_SEATS} seats."
        )

    event.total_seats += seats
    event.available_seats += seats
    session.commit()
    return event


def _lock_event(session: Session, event_id: uuid.UUID) -> Event:
    """Load an event and make other changes to it wait until this transaction ends.

    Without the lock, two requests could both read the same seat counts, and the second
    to save would undo the first.
    """
    return _find_event(session, _visible_event(event_id).with_for_update())


def _upcoming_events() -> Select[tuple[Event]]:
    # The id decides between events that start together, so pages never overlap.
    return (
        select(Event)
        .where(Event.archived_at.is_(None), Event.start_at > datetime.now(UTC))
        .order_by(Event.start_at, Event.id)
    )


def _visible_event(event_id: uuid.UUID) -> Select[tuple[Event]]:
    return select(Event).where(Event.id == event_id, Event.archived_at.is_(None))


def _find_event(session: Session, query: Select[tuple[Event]]) -> Event:
    event = session.scalar(query)
    if event is None:
        raise AppError(404, "EVENT_NOT_FOUND", "This event does not exist.")
    return event


def _require_not_started(event: Event) -> None:
    if event.start_at <= datetime.now(UTC):
        raise AppError(409, "EVENT_ALREADY_STARTED", "This event has already started.")


def _require_future_start(data: EventRequest) -> None:
    if data.start_at <= datetime.now(UTC):
        raise AppError(400, "EVENT_START_NOT_IN_FUTURE", "The event must start in the future.")


def _commit_with_unique_code(session: Session) -> None:
    try:
        session.commit()
    except IntegrityError as error:
        # As with emails, only the database can settle two simultaneous requests.
        if error.orig.diag.constraint_name != "uq_events_event_code":
            raise
        raise AppError(
            409, "EVENT_CODE_ALREADY_EXISTS", "Another event already uses this code."
        ) from error
