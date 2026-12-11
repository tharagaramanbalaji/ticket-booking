from fastapi import APIRouter, Depends

from app.core.dependencies import DatabaseSession, require_admin
from app.events import service
from app.events.models import Event
from app.events.schemas import EventRequest, EventResponse

router = APIRouter(prefix="/api/events", tags=["events"])


@router.post(
    "", status_code=201, response_model=EventResponse, dependencies=[Depends(require_admin)]
)
def create_event(data: EventRequest, session: DatabaseSession) -> Event:
    return service.create_event(session, data)
