from datetime import UTC, datetime, timedelta

import pytest

from app.auth.models import UserRole
from app.bookings.models import BookingStatus


def days_ago(days):
    return datetime.now(UTC) - timedelta(days=days)


def my_bookings(client, headers, **params):
    return client.get("/api/bookings/me", params=params, headers=headers)


def test_a_customer_sees_their_booking(client, signed_in, add_event, store_booking):
    user, headers = signed_in()
    event = add_event(ticket_price=499)
    booking = store_booking(user, event, tickets=2)

    response = my_bookings(client, headers)

    assert response.status_code == 200
    body = response.json()
    assert (body["page"], body["page_size"], body["total"], body["total_pages"]) == (1, 20, 1, 1)
    [item] = body["items"]
    assert item["id"] == str(booking.id)
    assert (item["tickets"], item["total_price"], item["status"]) == (2, "998.00", "confirmed")
    assert item["event"]["id"] == str(event.id)
    assert item["event"]["name"] == "Chennai Music Night"


def test_other_peoples_bookings_are_not_shown(client, signed_in, add_event, store_booking):
    asha, asha_headers = signed_in("asha@example.com")
    ravi, _ = signed_in("ravi@example.com")
    event = add_event()
    own = store_booking(asha, event)
    store_booking(ravi, event)

    response = my_bookings(client, asha_headers)

    assert [item["id"] for item in response.json()["items"]] == [str(own.id)]


def test_the_newest_booking_comes_first(client, signed_in, add_event, store_booking):
    user, headers = signed_in()
    event = add_event()
    middle = store_booking(user, event, tickets=1, booked_at=days_ago(2))
    oldest = store_booking(user, event, tickets=1, booked_at=days_ago(3))
    newest = store_booking(user, event, tickets=1, booked_at=days_ago(1))

    response = my_bookings(client, headers)

    ids = [item["id"] for item in response.json()["items"]]
    assert ids == [str(newest.id), str(middle.id), str(oldest.id)]


def test_past_archived_and_cancelled_bookings_are_kept(
    client, signed_in, add_event, store_booking
):
    user, headers = signed_in()
    past = add_event(event_code="OLD-01", start_at=days_ago(10))
    archived = add_event(event_code="GONE-01", archived_at=datetime.now(UTC))
    upcoming = add_event(event_code="NEXT-01")
    store_booking(user, past, booked_at=days_ago(20))
    store_booking(user, archived, booked_at=days_ago(19))
    store_booking(
        user,
        upcoming,
        booked_at=days_ago(18),
        status=BookingStatus.CANCELLED,
        cancelled_at=days_ago(17),
    )

    response = my_bookings(client, headers)

    items = response.json()["items"]
    assert [item["event"]["id"] for item in items] == [
        str(upcoming.id),
        str(archived.id),
        str(past.id),
    ]
    assert items[0]["status"] == "cancelled"
    assert items[0]["cancelled_at"] is not None
    assert items[1]["event"]["archived_at"] is not None


def test_bookings_come_in_pages(client, signed_in, add_event, store_booking):
    user, headers = signed_in()
    event = add_event(total_seats=10, available_seats=10)
    bookings = [store_booking(user, event, tickets=1, booked_at=days_ago(n)) for n in range(1, 6)]

    response = my_bookings(client, headers, page=2, page_size=2)

    body = response.json()
    assert (body["page"], body["page_size"], body["total"], body["total_pages"]) == (2, 2, 5, 3)
    assert [item["id"] for item in body["items"]] == [str(b.id) for b in bookings[2:4]]


def test_bookings_made_at_the_same_moment_never_repeat_across_pages(
    client, signed_in, add_event, store_booking
):
    user, headers = signed_in()
    event = add_event()
    moment = days_ago(1)
    stored = [store_booking(user, event, tickets=1, booked_at=moment) for _ in range(5)]

    pages = [my_bookings(client, headers, page=n, page_size=2).json()["items"] for n in (1, 2, 3)]

    # The id settles the order, so every page agrees on it.
    ids = [item["id"] for page in pages for item in page]
    assert ids == sorted((str(booking.id) for booking in stored), reverse=True)


def test_a_customer_without_bookings_gets_an_empty_page(client, signed_in):
    _, headers = signed_in()

    response = my_bookings(client, headers)

    assert response.json() == {"items": [], "page": 1, "page_size": 20, "total": 0, "total_pages": 0}


def test_admins_have_no_bookings(client, signed_in):
    _, headers = signed_in("admin@example.com", role=UserRole.ADMIN)

    response = my_bookings(client, headers)

    assert response.status_code == 200
    assert response.json()["items"] == []


def test_my_bookings_needs_a_login(client):
    response = client.get("/api/bookings/me")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "NOT_AUTHENTICATED"


@pytest.mark.parametrize(
    "params", [{"page": 0}, {"page_size": 0}, {"page_size": 101}, {"user_id": "someone"}]
)
def test_invalid_paging_and_unknown_parameters_are_rejected(client, signed_in, params):
    _, headers = signed_in()

    response = my_bookings(client, headers, **params)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
