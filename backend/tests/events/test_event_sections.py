from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest

from app.auth.models import UserRole

START_AT = (datetime.now(UTC) + timedelta(days=30)).replace(microsecond=0)

BASE_EVENT = {
    "event_code": "MUM-ROCK-01",
    "name": "Mumbai Stadium Live",
    "description": "Arena concert with tiered zones.",
    "venue": "NSCI Dome, Mumbai",
    "category": "concert",
    "start_at": START_AT.isoformat(),
    "timezone": "Asia/Kolkata",
}

THREE_SECTIONS = [
    {"name": "Fanpit", "ticket_price": "2499.00", "total_seats": 50},
    {"name": "VIP", "ticket_price": "1499.00", "total_seats": 150},
    {"name": "GA", "ticket_price": "499.00", "total_seats": 400},
]


def test_admin_can_create_and_read_event_with_sections(client, auth_headers):
    admin_headers = auth_headers(UserRole.ADMIN)
    customer_headers = auth_headers(UserRole.CUSTOMER)

    response = client.post(
        "/api/events",
        json=BASE_EVENT | {"sections": THREE_SECTIONS},
        headers=admin_headers,
    )

    assert response.status_code == 201
    body = response.json()
    assert body["ticket_price"] == "499.00"
    assert body["total_seats"] == 600
    assert body["available_seats"] == 600
    assert [
        (s["name"], s["ticket_price"], s["total_seats"], s["available_seats"], s["sort_order"])
        for s in body["sections"]
    ] == [
        ("Fanpit", "2499.00", 50, 50, 0),
        ("VIP", "1499.00", 150, 150, 1),
        ("GA", "499.00", 400, 400, 2),
    ]

    details = client.get(f"/api/events/{body['id']}", headers=customer_headers)
    assert details.status_code == 200
    assert len(details.json()["sections"]) == 3


@pytest.mark.parametrize(
    "sections",
    [
        [],
        [{"name": "Only one", "ticket_price": "499.00", "total_seats": 100}],
        [
            {"name": "A", "ticket_price": "100.00", "total_seats": 10},
            {"name": "B", "ticket_price": "200.00", "total_seats": 10},
            {"name": "C", "ticket_price": "300.00", "total_seats": 10},
            {"name": "D", "ticket_price": "400.00", "total_seats": 10},
            {"name": "E", "ticket_price": "500.00", "total_seats": 10},
        ],
        [
            {"name": "VIP", "ticket_price": "1499.00", "total_seats": 50},
            {"name": " vip ", "ticket_price": "999.00", "total_seats": 100},
        ],
    ],
    ids=["empty", "one-section", "five-sections", "duplicate-name"],
)
def test_invalid_section_configurations_are_rejected(client, auth_headers, sections):
    response = client.post(
        "/api/events",
        json=BASE_EVENT | {"sections": sections},
        headers=auth_headers(UserRole.ADMIN),
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_price_search_matches_any_section_price(client, auth_headers):
    admin_headers = auth_headers(UserRole.ADMIN)
    customer_headers = auth_headers(UserRole.CUSTOMER)
    created = client.post(
        "/api/events",
        json=BASE_EVENT | {"sections": THREE_SECTIONS},
        headers=admin_headers,
    ).json()

    hit_vip = client.get(
        "/api/events/search",
        params={"min_price": "1400", "max_price": "1600"},
        headers=customer_headers,
    )
    miss = client.get(
        "/api/events/search",
        params={"min_price": "3000", "max_price": "4000"},
        headers=customer_headers,
    )

    assert [e["id"] for e in hit_vip.json()["items"]] == [created["id"]]
    assert miss.json()["items"] == []


def test_adding_seats_targets_a_specific_section(client, auth_headers):
    admin_headers = auth_headers(UserRole.ADMIN)
    event = client.post(
        "/api/events",
        json=BASE_EVENT | {"sections": THREE_SECTIONS},
        headers=admin_headers,
    ).json()
    vip_id = event["sections"][1]["id"]

    missing_section = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 25},
        headers=admin_headers,
    )
    assert missing_section.status_code == 400
    assert missing_section.json()["error"]["code"] == "SECTION_REQUIRED"

    updated = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 25, "section_id": vip_id},
        headers=admin_headers,
    )
    assert updated.status_code == 200
    body = updated.json()
    assert (body["total_seats"], body["available_seats"]) == (625, 625)
    vip = next(s for s in body["sections"] if s["id"] == vip_id)
    assert (vip["total_seats"], vip["available_seats"]) == (175, 175)


def test_updating_sectioned_event_protects_booked_sections(client, auth_headers):
    admin_headers = auth_headers(UserRole.ADMIN)
    customer_headers = auth_headers(UserRole.CUSTOMER)
    event = client.post(
        "/api/events",
        json=BASE_EVENT | {"sections": THREE_SECTIONS},
        headers=admin_headers,
    ).json()
    fanpit, vip, ga = event["sections"]

    # Book 5 VIP seats
    booked = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 5, "section_id": vip["id"]},
        headers=customer_headers,
    )
    assert booked.status_code == 201

    # Cannot drop booked section
    drop_vip = client.put(
        f"/api/events/{event['id']}",
        json=BASE_EVENT
        | {
            "sections": [
                {"id": fanpit["id"], "name": "Fanpit", "ticket_price": "2499.00", "total_seats": 50},
                {"id": ga["id"], "name": "GA", "ticket_price": "499.00", "total_seats": 400},
            ]
        },
        headers=admin_headers,
    )
    assert drop_vip.status_code == 409
    assert drop_vip.json()["error"]["code"] == "SECTION_HAS_BOOKINGS"

    # Cannot shrink booked section below 5
    shrink_vip = client.put(
        f"/api/events/{event['id']}",
        json=BASE_EVENT
        | {
            "sections": [
                {"id": fanpit["id"], "name": "Fanpit", "ticket_price": "2499.00", "total_seats": 50},
                {"id": vip["id"], "name": "VIP", "ticket_price": "1499.00", "total_seats": 4},
                {"id": ga["id"], "name": "GA", "ticket_price": "499.00", "total_seats": 400},
            ]
        },
        headers=admin_headers,
    )
    assert shrink_vip.status_code == 409
    assert shrink_vip.json()["error"]["code"] == "CAPACITY_BELOW_BOOKED"

    # Updating capacity above booked + price updates available cleanly
    ok = client.put(
        f"/api/events/{event['id']}",
        json=BASE_EVENT
        | {
            "sections": [
                {"id": fanpit["id"], "name": "Fanpit", "ticket_price": "2699.00", "total_seats": 50},
                {"id": vip["id"], "name": "VIP Lounge", "ticket_price": "1799.00", "total_seats": 100},
                {"id": ga["id"], "name": "GA", "ticket_price": "599.00", "total_seats": 400},
            ]
        },
        headers=admin_headers,
    )
    assert ok.status_code == 200
    body = ok.json()
    assert Decimal(body["ticket_price"]) == Decimal("599.00")
    assert (body["total_seats"], body["available_seats"]) == (550, 545)
    updated_vip = next(s for s in body["sections"] if s["id"] == vip["id"])
    assert (updated_vip["name"], updated_vip["total_seats"], updated_vip["available_seats"]) == (
        "VIP Lounge",
        100,
        95,
    )
