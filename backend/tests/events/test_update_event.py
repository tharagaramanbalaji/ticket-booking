import uuid
from datetime import UTC, datetime, timedelta, timezone
from decimal import Decimal

import pytest

from app.auth.models import UserRole


def request_body(event, **changes):
    """The event's current details with some changes, as the edit form sends them."""
    return {
        "event_code": event.event_code,
        "name": event.name,
        "description": event.description,
        "venue": event.venue,
        "category": event.category,
        "start_at": event.start_at.isoformat(),
        "timezone": event.timezone,
        "ticket_price": str(event.ticket_price),
        "total_seats": event.total_seats,
    } | changes


@pytest.fixture
def update(client, auth_headers):
    headers = auth_headers(UserRole.ADMIN)

    def send(event, **changes):
        body = request_body(event, **changes)
        return client.put(f"/api/events/{event.id}", json=body, headers=headers)

    return send


def assert_error(response, status_code, code):
    assert response.status_code == status_code
    assert response.json()["error"]["code"] == code


def test_an_admin_can_change_every_detail(update, add_event, session):
    event = add_event()
    new_start = event.start_at + timedelta(days=1)

    response = update(
        event,
        event_code="mdu-02",
        name="Madurai Food Festival",
        description="Street food from across Tamil Nadu.",
        venue="Tamukkam Ground",
        category="food",
        start_at=new_start.isoformat(),
        timezone="Asia/Colombo",
        ticket_price="50.50",
        total_seats=25,
    )

    assert response.status_code == 200
    session.refresh(event)
    assert response.json()["id"] == str(event.id)
    assert response.json()["event_code"] == event.event_code == "MDU-02"
    assert response.json()["name"] == event.name == "Madurai Food Festival"
    assert event.description == "Street food from across Tamil Nadu."
    assert (event.venue, event.category) == ("Tamukkam Ground", "food")
    assert (event.start_at, event.timezone) == (new_start, "Asia/Colombo")
    assert event.ticket_price == Decimal("50.50")
    assert (event.total_seats, event.available_seats) == (25, 25)
    assert event.updated_at > event.created_at


@pytest.mark.parametrize(
    ("role", "status_code"), [(None, 401), (UserRole.CUSTOMER, 403)], ids=["visitor", "customer"]
)
def test_only_admins_can_update(client, auth_headers, add_event, session, role, status_code):
    event = add_event()
    headers = auth_headers(role) if role else {}

    response = client.put(
        f"/api/events/{event.id}", json=request_body(event, name="Changed"), headers=headers
    )

    assert response.status_code == status_code
    session.refresh(event)
    assert event.name == "Chennai Music Night"


@pytest.mark.parametrize(("total_seats", "available_seats"), [(20, 13), (8, 1), (7, 0)])
def test_changing_capacity_keeps_the_booked_seats(
    update, add_event, session, total_seats, available_seats
):
    event = add_event(total_seats=10, available_seats=3)  # 7 seats are booked.

    response = update(event, total_seats=total_seats)

    assert response.status_code == 200
    session.refresh(event)
    assert (event.total_seats, event.available_seats) == (total_seats, available_seats)


def test_capacity_cannot_drop_below_the_booked_seats(update, add_event, session):
    event = add_event(total_seats=10, available_seats=3)

    response = update(event, total_seats=6)

    assert_error(response, 409, "CAPACITY_BELOW_BOOKED")
    assert response.json()["error"]["details"] == {"booked": 7}
    session.refresh(event)
    assert (event.total_seats, event.available_seats) == (10, 3)


def test_seats_sold_during_an_update_are_counted(
    client, auth_headers, add_event, session, send_during_change
):
    event = add_event(total_seats=10, available_seats=10)
    headers = auth_headers(UserRole.ADMIN)
    url, body = f"/api/events/{event.id}", request_body(event, total_seats=1)

    response = send_during_change(
        lambda: client.put(url, json=body, headers=headers), event, available_seats=8
    )

    assert_error(response, 409, "CAPACITY_BELOW_BOOKED")
    session.refresh(event)
    assert (event.total_seats, event.available_seats) == (10, 8)


@pytest.mark.parametrize(
    "new_schedule", [{"start_at": "2099-01-20T19:00:00+05:30"}, {"timezone": "Asia/Dubai"}]
)
def test_the_schedule_is_locked_once_seats_are_booked(update, add_event, session, new_schedule):
    event = add_event(total_seats=10, available_seats=9)
    original_schedule = (event.start_at, event.timezone)

    assert_error(update(event, **new_schedule), 409, "EVENT_SCHEDULE_LOCKED")

    session.refresh(event)
    assert (event.start_at, event.timezone) == original_schedule


def test_other_details_can_change_while_seats_are_booked(update, add_event):
    event = add_event(total_seats=10, available_seats=9)
    ist = timezone(timedelta(hours=5, minutes=30))

    # The same moment written with another offset is not a schedule change.
    response = update(
        event, name="Renamed", ticket_price="10", start_at=event.start_at.astimezone(ist).isoformat()
    )

    assert response.status_code == 200
    assert (response.json()["name"], response.json()["ticket_price"]) == ("Renamed", "10.00")


def test_an_event_cannot_move_to_the_past(update, add_event):
    yesterday = datetime.now(UTC) - timedelta(days=1)

    response = update(add_event(), start_at=yesterday.isoformat())

    assert_error(response, 400, "EVENT_START_NOT_IN_FUTURE")


def test_a_started_event_cannot_be_updated(update, add_event):
    event = add_event(start_at=datetime.now(UTC) - timedelta(minutes=1))

    response = update(event, start_at="2099-01-20T19:00:00+05:30")

    assert_error(response, 409, "EVENT_ALREADY_STARTED")


def test_an_event_cannot_take_the_code_of_another(update, add_event):
    add_event(event_code="CHN-01", archived_at=datetime.now(UTC))
    event = add_event(event_code="CHN-02")

    assert_error(update(event, event_code="chn-01"), 409, "EVENT_CODE_ALREADY_EXISTS")


def test_an_archived_event_cannot_be_updated(update, add_event):
    event = add_event(archived_at=datetime.now(UTC))

    assert_error(update(event), 404, "EVENT_NOT_FOUND")


def test_a_missing_event_cannot_be_updated(client, auth_headers, add_event):
    body = request_body(add_event())

    response = client.put(
        f"/api/events/{uuid.uuid4()}", json=body, headers=auth_headers(UserRole.ADMIN)
    )

    assert_error(response, 404, "EVENT_NOT_FOUND")


def test_available_seats_cannot_be_set(update, add_event):
    assert_error(update(add_event(), available_seats=5), 422, "VALIDATION_ERROR")
