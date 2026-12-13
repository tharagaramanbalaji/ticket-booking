import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import Select, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.errors import AppError
from app.core.pagination import PageParams, paginate
from app.events.models import Event, EventSection
from app.events.schemas import MAX_SEATS, EventRequest, EventSearchParams, EventSectionInput


def create_event(session: Session, data: EventRequest) -> Event:
    _require_future_start(data)
    payload = data.model_dump(exclude={"sections", "ticket_price", "total_seats"})
    if data.sections is not None:
        total_seats = _checked_total_seats(data.sections)
        min_price = min(s.ticket_price for s in data.sections)
        sections = [
            EventSection(
                name=s.name,
                ticket_price=s.ticket_price,
                total_seats=s.total_seats,
                available_seats=s.total_seats,
                sort_order=idx,
            )
            for idx, s in enumerate(data.sections)
        ]
        event = Event(
            **payload,
            ticket_price=min_price,
            total_seats=total_seats,
            available_seats=total_seats,
            sections=sections,
        )
    else:
        assert data.ticket_price is not None and data.total_seats is not None
        event = Event(
            **payload,
            ticket_price=data.ticket_price,
            total_seats=data.total_seats,
            available_seats=data.total_seats,
        )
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
    if params.min_price is not None or params.max_price is not None:
        section_filters = []
        event_filters = []
        if params.min_price is not None:
            section_filters.append(EventSection.ticket_price >= params.min_price)
            event_filters.append(Event.ticket_price >= params.min_price)
        if params.max_price is not None:
            section_filters.append(EventSection.ticket_price <= params.max_price)
            event_filters.append(Event.ticket_price <= params.max_price)
        query = query.where(
            or_(
                Event.sections.any(_and_all(section_filters)),
                (~Event.sections.any() & _and_all(event_filters)),
            )
        )
    return paginate(session, query, params)


def get_event(session: Session, event_id: uuid.UUID) -> Event:
    """Started events are included, so that their page can explain why booking is closed."""
    return _find_event(session, _visible_event(event_id))


def update_event(session: Session, event_id: uuid.UUID, data: EventRequest) -> Event:
    event = lock_event(session, event_id)
    require_not_started(event)
    _require_future_start(data)
    existing_sections = lock_sections(session, event_id)

    booked_seats = event.total_seats - event.available_seats
    schedule_changes = (data.start_at, data.timezone) != (event.start_at, event.timezone)
    if booked_seats and schedule_changes:
        raise AppError(
            409,
            "EVENT_SCHEDULE_LOCKED",
            "The date, time and timezone cannot change because tickets are already booked.",
        )

    scalar_fields = data.model_dump(exclude={"sections", "ticket_price", "total_seats"})
    if data.sections is not None:
        if not existing_sections and booked_seats:
            raise AppError(
                409,
                "EVENT_SECTIONS_LOCKED",
                "Sections cannot be added after tickets have been booked.",
            )
        _sync_event_sections(session, event, existing_sections, data.sections)
    else:
        if existing_sections and booked_seats:
            raise AppError(
                409,
                "EVENT_SECTIONS_LOCKED",
                "Sections cannot be removed after tickets have been booked.",
            )
        assert data.ticket_price is not None and data.total_seats is not None
        if data.total_seats < booked_seats:
            raise AppError(
                409,
                "CAPACITY_BELOW_BOOKED",
                f"Total seats cannot be lower than the {booked_seats} already booked.",
                {"booked": booked_seats},
            )
        event.sections.clear()
        event.ticket_price = data.ticket_price
        event.total_seats = data.total_seats
        event.available_seats = data.total_seats - booked_seats

    for field, value in scalar_fields.items():
        setattr(event, field, value)
    _commit_with_unique_code(session)
    session.expire(event, ["sections"])
    return event


def archive_event(session: Session, event_id: uuid.UUID) -> None:
    """Hide an event for good. The row stays, because bookings refer to it."""
    event = lock_event(session, event_id)
    event.archived_at = datetime.now(UTC)
    session.commit()


def add_seats(
    session: Session, event_id: uuid.UUID, seats: int, section_id: uuid.UUID | None = None
) -> Event:
    event = lock_event(session, event_id)
    require_not_started(event)
    sections = lock_sections(session, event_id)
    if sections:
        if section_id is None:
            raise AppError(400, "SECTION_REQUIRED", "Choose a section to add seats to.")
        target = next((s for s in sections if s.id == section_id), None)
        if target is None:
            raise AppError(404, "SECTION_NOT_FOUND", "This ticket section does not exist.")
        if event.total_seats + seats > MAX_SEATS:
            raise AppError(
                400, "SEAT_LIMIT_EXCEEDED", f"An event can have at most {MAX_SEATS} seats."
            )
        target.total_seats += seats
        target.available_seats += seats
    else:
        if section_id is not None:
            raise AppError(404, "SECTION_NOT_FOUND", "This ticket section does not exist.")
        if event.total_seats + seats > MAX_SEATS:
            raise AppError(
                400, "SEAT_LIMIT_EXCEEDED", f"An event can have at most {MAX_SEATS} seats."
            )

    event.total_seats += seats
    event.available_seats += seats
    session.commit()
    session.expire(event, ["sections"])
    return event


def lock_event(session: Session, event_id: uuid.UUID) -> Event:
    """Load an event and make other changes to it wait until this transaction ends.

    Without the lock, two requests could both read the same seat counts, and the second
    to save would undo the first.
    """
    return _find_event(session, _visible_event(event_id).with_for_update())


def lock_sections(session: Session, event_id: uuid.UUID) -> list[EventSection]:
    return list(
        session.scalars(
            select(EventSection)
            .where(EventSection.event_id == event_id)
            .order_by(EventSection.sort_order)
            .with_for_update()
        )
    )


def _checked_total_seats(sections: list[EventSectionInput]) -> int:
    total = sum(s.total_seats for s in sections)
    if total > MAX_SEATS:
        raise AppError(400, "SEAT_LIMIT_EXCEEDED", f"An event can have at most {MAX_SEATS} seats.")
    return total


def _sync_event_sections(
    session: Session,
    event: Event,
    existing: list[EventSection],
    incoming: list[EventSectionInput],
) -> None:
    total_seats = _checked_total_seats(incoming)
    by_id = {sec.id: sec for sec in existing}
    by_name = {sec.name.lower(): sec for sec in existing}
    matched_ids: set[uuid.UUID] = set()
    plan: list[tuple[EventSection | None, EventSectionInput, int]] = []

    for idx, item in enumerate(incoming):
        sec: EventSection | None = None
        if item.id is not None:
            sec = by_id.get(item.id)
            if sec is None:
                raise AppError(404, "SECTION_NOT_FOUND", "This ticket section does not exist.")
        else:
            sec = by_name.get(item.name.lower())
        if sec is not None:
            booked = sec.total_seats - sec.available_seats
            if item.total_seats < booked:
                raise AppError(
                    409,
                    "CAPACITY_BELOW_BOOKED",
                    f"Total seats for {item.name} cannot be lower than the {booked} already booked.",
                    {"booked": booked},
                )
            matched_ids.add(sec.id)
        plan.append((sec, item, idx))

    for sec in existing:
        if sec.id not in matched_ids:
            if sec.total_seats - sec.available_seats > 0:
                raise AppError(
                    409,
                    "SECTION_HAS_BOOKINGS",
                    f"Section '{sec.name}' cannot be removed because tickets are already booked.",
                )
            session.delete(sec)
    session.flush()

    available_total = 0
    for sec, item, idx in plan:
        if sec is not None:
            booked = sec.total_seats - sec.available_seats
            sec.name = item.name
            sec.ticket_price = item.ticket_price
            sec.total_seats = item.total_seats
            sec.available_seats = item.total_seats - booked
            sec.sort_order = idx
            available_total += sec.available_seats
        else:
            new_sec = EventSection(
                event_id=event.id,
                name=item.name,
                ticket_price=item.ticket_price,
                total_seats=item.total_seats,
                available_seats=item.total_seats,
                sort_order=idx,
            )
            session.add(new_sec)
            available_total += item.total_seats

    event.ticket_price = min(item.ticket_price for item in incoming)
    event.total_seats = total_seats
    event.available_seats = available_total


def _and_all(clauses: list[Any]) -> Any:
    result = clauses[0]
    for clause in clauses[1:]:
        result = result & clause
    return result


def _upcoming_events() -> Select[tuple[Event]]:
    # The id decides between events that start together, so pages never overlap.
    return (
        select(Event)
        .options(selectinload(Event.sections))
        .where(Event.archived_at.is_(None), Event.start_at > datetime.now(UTC))
        .order_by(Event.start_at, Event.id)
    )


def _visible_event(event_id: uuid.UUID) -> Select[tuple[Event]]:
    return (
        select(Event)
        .options(selectinload(Event.sections))
        .where(Event.id == event_id, Event.archived_at.is_(None))
    )


def _find_event(session: Session, query: Select[tuple[Event]]) -> Event:
    event = session.scalar(query)
    if event is None:
        raise AppError(404, "EVENT_NOT_FOUND", "This event does not exist.")
    return event


def require_not_started(event: Event) -> None:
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
