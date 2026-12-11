from datetime import UTC, datetime, timedelta

import pytest

from app.auth.models import UserRole

NOW = datetime.now(UTC)


@pytest.fixture
def list_events(client, auth_headers):
    headers = auth_headers(UserRole.CUSTOMER)
    return lambda **params: client.get("/api/events", params=params, headers=headers)


def codes(response):
    return [event["event_code"] for event in response.json()["items"]]


def test_only_upcoming_events_are_listed_soonest_first(list_events, add_event):
    add_event(event_code="LATER", start_at=NOW + timedelta(days=2))
    add_event(event_code="SOONER", start_at=NOW + timedelta(days=1))
    add_event(event_code="STARTED", start_at=NOW - timedelta(minutes=1))
    add_event(event_code="ARCHIVED", archived_at=NOW)

    response = list_events()

    assert response.status_code == 200
    assert codes(response) == ["SOONER", "LATER"]
    assert response.json() | {"items": []} == {
        "items": [],
        "page": 1,
        "page_size": 20,
        "total": 2,
        "total_pages": 1,
    }


def test_sold_out_events_are_listed(list_events, add_event):
    add_event(event_code="SOLD-OUT", available_seats=0)

    assert codes(list_events()) == ["SOLD-OUT"]


def test_results_are_split_into_pages(list_events, add_event):
    # All start together, so only a stable order keeps events from repeating or going missing.
    start_at = NOW + timedelta(days=1)
    for number in range(5):
        add_event(event_code=f"E{number}", start_at=start_at)

    pages = [list_events(page=page, page_size=2) for page in (1, 2, 3, 4)]

    assert [len(codes(page)) for page in pages] == [2, 2, 1, 0]
    assert sorted(code for page in pages for code in codes(page)) == ["E0", "E1", "E2", "E3", "E4"]
    for page in pages:
        assert (page.json()["total"], page.json()["total_pages"]) == (5, 3)


def test_no_events_is_an_empty_page(list_events):
    assert list_events().json() == {
        "items": [],
        "page": 1,
        "page_size": 20,
        "total": 0,
        "total_pages": 0,
    }


@pytest.mark.parametrize(
    ("parameter", "value"),
    [
        ("page", 0),
        ("page", 10**30),  # Too large for a database offset.
        ("page", "one"),
        ("page_size", 0),
        ("page_size", 101),
        ("unknown", 1),
    ],
)
def test_invalid_parameters_are_rejected(list_events, parameter, value):
    response = list_events(**{parameter: value})

    assert response.status_code == 422
    fields = response.json()["error"]["details"]["fields"]
    assert [item["field"] for item in fields] == [f"query.{parameter}"]


def test_the_largest_page_size_is_accepted(list_events):
    assert list_events(page_size=100).status_code == 200


def test_listing_events_requires_login(client):
    assert client.get("/api/events").status_code == 401
