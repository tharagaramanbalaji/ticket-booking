import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query

from app.core.dependencies import DatabaseSession, get_current_user, require_admin
from app.core.pagination import Page, PageParams
from app.events import service
from app.events.models import Event
from app.events.schemas import (
    AddSeatsRequest,
    EventRequest,
    EventResponse,
    EventSearchParams,
)

router = APIRouter(prefix="/api/events", tags=["events"])

SIGNED_IN = [Depends(get_current_user)]
ADMIN_ONLY = [Depends(require_admin)]


@router.get("", response_model=Page[EventResponse], dependencies=SIGNED_IN)
def list_events(
    params: Annotated[PageParams, Query()], session: DatabaseSession
) -> dict[str, Any]:
    return service.list_events(session, params)


# Declared before /{event_id}, which would otherwise treat "search" as an ID.
@router.get("/search", response_model=Page[EventResponse], dependencies=SIGNED_IN)
def search_events(
    params: Annotated[EventSearchParams, Query()], session: DatabaseSession
) -> dict[str, Any]:
    return service.search_events(session, params)


@router.get("/{event_id}", response_model=EventResponse, dependencies=SIGNED_IN)
def get_event(event_id: uuid.UUID, session: DatabaseSession) -> Event:
    return service.get_event(session, event_id)


@router.post("", status_code=201, response_model=EventResponse, dependencies=ADMIN_ONLY)
def create_event(data: EventRequest, session: DatabaseSession) -> Event:
    return service.create_event(session, data)


@router.put("/{event_id}", response_model=EventResponse, dependencies=ADMIN_ONLY)
def update_event(event_id: uuid.UUID, data: EventRequest, session: DatabaseSession) -> Event:
    return service.update_event(session, event_id, data)


@router.delete("/{event_id}", status_code=204, dependencies=ADMIN_ONLY)
def archive_event(event_id: uuid.UUID, session: DatabaseSession) -> None:
    service.archive_event(session, event_id)


@router.post("/{event_id}/add-seats", response_model=EventResponse, dependencies=ADMIN_ONLY)
def add_seats(event_id: uuid.UUID, data: AddSeatsRequest, session: DatabaseSession) -> Event:
    return service.add_seats(session, event_id, data.seats, data.section_id)
