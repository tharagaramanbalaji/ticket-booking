import uuid
from datetime import UTC, datetime, timedelta

import pytest

from app.auth.models import UserRole


@pytest.fixture
def add_seats(client, auth_headers):
    headers = auth_headers(UserRole.ADMIN)

    def send(event_id, seats):
        url = f"/api/events/{event_id}/add-seats"
        return client.post(url, json={"seats": seats}, headers=headers)

    return send


def seats_of(event, session):
    session.refresh(event)
    return event.total_seats, event.available_seats


def test_adding_seats_raises_both_totals(add_seats, add_event, session):
    event = add_event(total_seats=10, available_seats=3)

    response = add_seats(event.id, 5)

    assert response.status_code == 200
    assert response.json()["id"] == str(event.id)
    assert (response.json()["total_seats"], response.json()["available_seats"]) == (15, 8)
    assert seats_of(event, session) == (15, 8)


def test_seats_sold_while_adding_seats_are_counted(
    add_seats, add_event, session, send_during_change
):
    event = add_event(total_seats=10, available_seats=10)
    event_id = event.id

    response = send_during_change(lambda: add_seats(event_id, 5), event, available_seats=8)

    assert response.status_code == 200
    assert seats_of(event, session) == (15, 13)


@pytest.mark.parametrize("seats", [0, -1, 1.5, "5", True, None])
def test_the_number_of_seats_must_be_a_positive_integer(add_seats, add_event, session, seats):
    event = add_event()

    response = add_seats(event.id, seats)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert seats_of(event, session) == (10, 10)


def test_the_total_cannot_exceed_what_can_be_stored(add_seats, add_event, session):
    event = add_event()

    response = add_seats(event.id, 2_147_483_647)

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "SEAT_LIMIT_EXCEEDED"
    assert seats_of(event, session) == (10, 10)


def test_a_started_event_cannot_get_more_seats(add_seats, add_event, session):
    event = add_event(start_at=datetime.now(UTC) - timedelta(minutes=1))

    response = add_seats(event.id, 5)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_ALREADY_STARTED"
    assert seats_of(event, session) == (10, 10)


def test_archived_and_missing_events_cannot_get_more_seats(add_seats, add_event):
    archived = add_event(archived_at=datetime.now(UTC))

    for event_id in (archived.id, uuid.uuid4()):
        response = add_seats(event_id, 5)
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"


@pytest.mark.parametrize(
    ("role", "status_code"), [(None, 401), (UserRole.CUSTOMER, 403)], ids=["visitor", "customer"]
)
def test_only_admins_can_add_seats(client, auth_headers, add_event, session, role, status_code):
    event = add_event()
    headers = auth_headers(role) if role else {}

    response = client.post(f"/api/events/{event.id}/add-seats", json={"seats": 5}, headers=headers)

    assert response.status_code == status_code
    assert seats_of(event, session) == (10, 10)
