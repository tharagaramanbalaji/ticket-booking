from datetime import UTC, datetime, timedelta

import pytest

from app.auth.models import UserRole

NOW = datetime.now(UTC)


@pytest.fixture
def search(client, auth_headers):
    headers = auth_headers(UserRole.CUSTOMER)
    return lambda **params: client.get("/api/events/search", params=params, headers=headers)


@pytest.fixture
def events(add_event):
    add_event(
        event_code="MUSIC",
        name="Chennai Music Night",
        venue="Music Academy",
        category="concert",
        start_at=datetime(2090, 1, 10, 12, tzinfo=UTC),
        ticket_price="499.00",
    )
    add_event(
        event_code="FOOD",
        name="Madurai Food Festival",
        venue="Tamukkam Ground",
        category="food",
        start_at=datetime(2090, 1, 20, 12, tzinfo=UTC),
        ticket_price="0.00",
    )
    add_event(
        event_code="JAZZ",
        name="Jazz Evening",
        venue="Chennai Trade Centre",
        category="concert",
        start_at=datetime(2090, 1, 30, 12, tzinfo=UTC),
        ticket_price="999.50",
    )


def codes(response):
    assert response.status_code == 200, response.text
    return [event["event_code"] for event in response.json()["items"]]


@pytest.mark.parametrize(
    ("filters", "expected"),
    [
        ({}, ["MUSIC", "FOOD", "JAZZ"]),
        ({"name": "music"}, ["MUSIC"]),
        ({"name": "  MUSIC n "}, ["MUSIC"]),
        ({"name": ""}, ["MUSIC", "FOOD", "JAZZ"]),
        ({"venue": "chennai"}, ["JAZZ"]),
        ({"category": "CONC"}, ["MUSIC", "JAZZ"]),
        ({"min_price": "499"}, ["MUSIC", "JAZZ"]),
        ({"max_price": "499"}, ["MUSIC", "FOOD"]),
        ({"min_price": "499", "max_price": "499"}, ["MUSIC"]),
        ({"start_date": "2090-01-20T12:00:00Z"}, ["FOOD", "JAZZ"]),
        ({"end_date": "2090-01-20T12:00:00Z"}, ["MUSIC", "FOOD"]),
        # 17:30 in India is 12:00 in UTC, exactly when the food festival starts.
        (
            {
                "start_date": "2090-01-20T17:30:00+05:30",
                "end_date": "2090-01-20T17:30:00+05:30",
            },
            ["FOOD"],
        ),
        ({"category": "concert", "max_price": "500"}, ["MUSIC"]),
        ({"name": "music", "category": "food"}, []),
    ],
)
def test_filters_narrow_the_results(search, events, filters, expected):
    assert codes(search(**filters)) == expected


@pytest.mark.parametrize("character", ["%", "_", "/", "\\"])
def test_special_characters_are_matched_literally(search, events, add_event, character):
    add_event(event_code="SPECIAL", name=f"Half{character}price")

    assert codes(search(name=character)) == ["SPECIAL"]


def test_started_and_archived_events_are_never_found(search, add_event):
    yesterday = NOW - timedelta(days=1)
    add_event(event_code="STARTED", start_at=yesterday)
    add_event(event_code="ARCHIVED", archived_at=NOW)

    assert codes(search(start_date=(yesterday - timedelta(days=1)).isoformat())) == []


def test_search_results_are_split_into_pages(search, events):
    response = search(category="concert", page=2, page_size=1)

    assert codes(response) == ["JAZZ"]
    assert (response.json()["total"], response.json()["total_pages"]) == (2, 2)


@pytest.mark.parametrize(
    ("parameter", "value"),
    [
        ("name", "a\x00b"),
        ("name", "a" * 201),
        ("min_price", "-1"),
        ("max_price", "free"),
        ("max_price", "1e999999"),  # PostgreSQL cannot read a number this large.
        ("start_date", "2090-01-20T12:00:00"),
        ("end_date", "tomorrow"),
        ("page_size", 101),
        ("colour", "red"),
    ],
)
def test_invalid_filters_are_rejected(search, parameter, value):
    response = search(**{parameter: value})

    assert response.status_code == 422
    fields = response.json()["error"]["details"]["fields"]
    assert [item["field"] for item in fields] == [f"query.{parameter}"]


@pytest.mark.parametrize(
    "filters",
    [
        {"min_price": "10", "max_price": "9.99"},
        {"start_date": "2090-01-20T12:00:01Z", "end_date": "2090-01-20T12:00:00Z"},
    ],
)
def test_backwards_ranges_are_rejected(search, filters):
    response = search(**filters)

    assert response.status_code == 422
    (problem,) = response.json()["error"]["details"]["fields"]
    assert all(parameter in problem["message"] for parameter in filters)


def test_searching_requires_login(client):
    assert client.get("/api/events/search").status_code == 401
