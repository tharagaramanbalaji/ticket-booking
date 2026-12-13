import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

from sqlalchemy import select, text

from app.auth.models import UserRole
from app.events.models import Event

START_AT = (datetime.now(UTC) + timedelta(days=30)).replace(microsecond=0)

EVENT_PAYLOAD = {
    "event_code": "BLR-FEST-01",
    "name": "Bengaluru Indie Fest",
    "description": "Outdoor stage with tiered standing zones.",
    "venue": "Palace Grounds, Bengaluru",
    "category": "concert",
    "start_at": START_AT.isoformat(),
    "timezone": "Asia/Kolkata",
    "sections": [
        {"name": "Fanpit", "ticket_price": "2499.00", "total_seats": 1},
        {"name": "VIP", "ticket_price": "1499.00", "total_seats": 20},
        {"name": "GA", "ticket_price": "699.00", "total_seats": 100},
    ],
}


def test_customer_books_and_cancels_a_specific_section(client, auth_headers):
    admin_headers = auth_headers(UserRole.ADMIN)
    customer_headers = auth_headers(UserRole.CUSTOMER)
    event = client.post("/api/events", json=EVENT_PAYLOAD, headers=admin_headers).json()
    fanpit, vip, ga = event["sections"]

    # Booking without section_id is refused
    missing = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers=customer_headers,
    )
    assert missing.status_code == 400
    assert missing.json()["error"]["code"] == "SECTION_REQUIRED"

    # Booking unknown section is 404
    wrong = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1, "section_id": str(uuid.uuid4())},
        headers=customer_headers,
    )
    assert wrong.status_code == 404
    assert wrong.json()["error"]["code"] == "SECTION_NOT_FOUND"

    # Booking VIP uses VIP price & decrements only VIP + event total
    booked = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 3, "section_id": vip["id"]},
        headers=customer_headers,
    )
    assert booked.status_code == 201
    b_json = booked.json()
    assert b_json["section_id"] == vip["id"]
    assert b_json["section_name"] == "VIP"
    assert b_json["unit_price_at_booking"] == "1499.00"
    assert b_json["total_price"] == "4497.00"

    # Fanpit has only 1 seat left even though GA has 100
    too_many = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2, "section_id": fanpit["id"]},
        headers=customer_headers,
    )
    assert too_many.status_code == 409
    assert too_many.json()["error"]["code"] == "INSUFFICIENT_SEATS"
    assert too_many.json()["error"]["details"] == {"requested": 2, "available": 1}

    after_book = client.get(f"/api/events/{event['id']}", headers=customer_headers).json()
    assert after_book["available_seats"] == 118
    assert [s["available_seats"] for s in after_book["sections"]] == [1, 17, 100]

    # Cancel restores VIP and event available seats
    cancelled = client.post(
        f"/api/bookings/{b_json['id']}/cancel",
        headers=customer_headers,
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["section_name"] == "VIP"

    after_cancel = client.get(f"/api/events/{event['id']}", headers=customer_headers).json()
    assert after_cancel["available_seats"] == 121
    assert [s["available_seats"] for s in after_cancel["sections"]] == [1, 20, 100]


def test_two_customers_racing_for_last_section_ticket_get_one_booking(
    client, create_user, auth_headers, session
):
    from app.core.security import create_access_token

    admin_headers = auth_headers(UserRole.ADMIN)
    event = client.post("/api/events", json=EVENT_PAYLOAD, headers=admin_headers).json()
    fanpit_id = event["sections"][0]["id"]
    url = f"/api/events/{event['id']}/book"
    headers = [
        {"Authorization": f"Bearer {create_access_token(create_user(email=email).id)}"}
        for email in ("asha@example.com", "ravi@example.com")
    ]

    session.execute(select(Event).where(Event.id == uuid.UUID(event["id"])).with_for_update())
    with ThreadPoolExecutor(2) as pool:
        futures = [
            pool.submit(client.post, url, json={"tickets": 1, "section_id": fanpit_id}, headers=h)
            for h in headers
        ]
        try:
            deadline = time.monotonic() + 5
            while time.monotonic() < deadline and not all(f.done() for f in futures):
                if session.scalar(text("SELECT count(*) FROM pg_locks WHERE NOT granted")) >= 2:
                    break
                time.sleep(0.01)
        finally:
            session.commit()
        responses = [future.result() for future in futures]

    assert sorted(r.status_code for r in responses) == [201, 409]
    refused = next(r for r in responses if r.status_code == 409)
    assert refused.json()["error"]["code"] == "INSUFFICIENT_SEATS"

    refreshed = client.get(f"/api/events/{event['id']}", headers=headers[0]).json()
    assert refreshed["sections"][0]["available_seats"] == 0
    assert refreshed["sections"][1]["available_seats"] == 20
