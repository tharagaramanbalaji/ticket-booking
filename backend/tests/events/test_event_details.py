import uuid
from datetime import UTC, datetime, timedelta

import pytest

from app.auth.models import UserRole


@pytest.mark.parametrize("role", list(UserRole))
def test_any_signed_in_user_can_view_an_event(client, auth_headers, add_event, role):
    event = add_event(name="Chennai Music Night", available_seats=4)

    response = client.get(f"/api/events/{event.id}", headers=auth_headers(role))

    assert response.status_code == 200
    body = response.json()
    assert (body["id"], body["name"]) == (str(event.id), "Chennai Music Night")
    assert (body["ticket_price"], body["available_seats"]) == ("499.00", 4)


def test_a_started_event_can_still_be_viewed(client, auth_headers, add_event):
    event = add_event(start_at=datetime.now(UTC) - timedelta(hours=1))

    response = client.get(f"/api/events/{event.id}", headers=auth_headers(UserRole.CUSTOMER))

    assert response.status_code == 200


def test_archived_and_missing_events_are_not_found(client, auth_headers, add_event):
    headers = auth_headers(UserRole.CUSTOMER)
    archived = add_event(archived_at=datetime.now(UTC))

    for event_id in (archived.id, uuid.uuid4()):
        response = client.get(f"/api/events/{event_id}", headers=headers)
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"


def test_viewing_an_event_requires_login(client, add_event):
    response = client.get(f"/api/events/{add_event().id}")

    assert response.status_code == 401
