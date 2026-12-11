from datetime import UTC, datetime

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.events.models import Event
from app.events.schemas import EventRequest


def create_event(session: Session, data: EventRequest) -> Event:
    if data.start_at <= datetime.now(UTC):
        raise AppError(
            400, "EVENT_START_NOT_IN_FUTURE", "The event must start in the future."
        )

    event = Event(**data.model_dump(), available_seats=data.total_seats)
    session.add(event)
    try:
        session.commit()
    except IntegrityError as error:
        # As with emails, only the database can settle two simultaneous requests.
        if error.orig.diag.constraint_name != "uq_events_event_code":
            raise
        raise AppError(
            409, "EVENT_CODE_ALREADY_EXISTS", "Another event already uses this code."
        ) from error
    return event
