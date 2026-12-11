import uuid
from datetime import UTC, datetime, timedelta

import pytest

from app.auth.models import UserRole


@pytest.fixture
def archive(client, auth_headers):
    headers = auth_headers(UserRole.ADMIN)
    return lambda event_id: client.delete(f"/api/events/{event_id}", headers=headers)


def test_deleting_an_event_archives_it_and_keeps_its_seats(archive, add_event, session):
    event = add_event(total_seats=10, available_seats=7)

    response = archive(event.id)

    assert response.status_code == 204
    assert response.content == b""
    session.refresh(event)
    assert event.archived_at is not None
    assert (event.total_seats, event.available_seats) == (10, 7)


def test_a_started_event_can_be_archived(archive, add_event, session):
    event = add_event(start_at=datetime.now(UTC) - timedelta(hours=1))

    assert archive(event.id).status_code == 204
    session.refresh(event)
    assert event.archived_at is not None


def test_an_archived_event_cannot_be_archived_again(archive, add_event, session):
    archived_at = datetime.now(UTC) - timedelta(days=1)
    event = add_event(archived_at=archived_at)

    response = archive(event.id)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"
    session.refresh(event)
    assert event.archived_at == archived_at


def test_a_missing_event_cannot_be_archived(archive):
    response = archive(uuid.uuid4())

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"


@pytest.mark.parametrize(
    ("role", "status_code"), [(None, 401), (UserRole.CUSTOMER, 403)], ids=["visitor", "customer"]
)
def test_only_admins_can_archive(client, auth_headers, add_event, session, role, status_code):
    event = add_event()
    headers = auth_headers(role) if role else {}

    response = client.delete(f"/api/events/{event.id}", headers=headers)

    assert response.status_code == status_code
    session.refresh(event)
    assert event.archived_at is None
