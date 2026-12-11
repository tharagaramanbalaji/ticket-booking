from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest
from sqlalchemy import func, select

from app.auth.models import User, UserRole

VALID_REGISTRATION = {
    "name": "Asha Rao",
    "email": "asha@example.com",
    "password": "correct horse battery",
}


def register(client, **changes):
    return client.post("/api/auth/register", json=VALID_REGISTRATION | changes)


def count_users(session):
    return session.scalar(select(func.count()).select_from(User))


def test_a_visitor_can_register_as_a_customer(client, session):
    response = register(client)

    assert response.status_code == 201
    user = session.scalars(select(User)).one()
    assert response.json() == {
        "id": str(user.id),
        "name": "Asha Rao",
        "email": "asha@example.com",
        "role": "customer",
        "created_at": user.created_at.isoformat().replace("+00:00", "Z"),
    }
    assert user.role is UserRole.CUSTOMER
    assert user.is_active


def test_the_password_is_stored_only_as_a_hash(client, session):
    response = register(client)

    user = session.scalars(select(User)).one()
    assert user.password_hash.startswith("$argon2id$")
    assert user.password_hash not in response.text


def test_the_email_and_name_are_normalized(client, session):
    register(client, name="  Asha Rao ", email="  Asha@Example.COM ")

    user = session.scalars(select(User)).one()
    assert (user.name, user.email) == ("Asha Rao", "asha@example.com")


@pytest.mark.parametrize("email", ["asha@example.com", "ASHA@example.com"])
def test_an_email_cannot_be_registered_twice(client, session, email):
    register(client)

    response = register(client, email=email)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"
    assert count_users(session) == 1


def test_simultaneous_registrations_create_one_account(client, session):
    start_together = Barrier(2)

    def register_at_the_same_time(_):
        start_together.wait()
        return register(client).status_code

    with ThreadPoolExecutor(2) as pool:
        status_codes = list(pool.map(register_at_the_same_time, range(2)))

    assert sorted(status_codes) == [201, 409]
    assert count_users(session) == 1


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("name", ""),
        ("name", "   "),
        ("name", "a" * 101),
        ("name", "Asha\x00Rao"),  # PostgreSQL cannot store this character.
        ("email", "not-an-email"),
        ("password", "a" * 7),
        ("password", "a" * 129),
    ],
)
def test_invalid_input_is_rejected(client, session, field, value):
    response = register(client, **{field: value})

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert [item["field"] for item in error["details"]["fields"]] == [f"body.{field}"]
    assert count_users(session) == 0


@pytest.mark.parametrize("length", [8, 128])
def test_passwords_at_the_length_limits_are_accepted(client, length):
    assert register(client, password="a" * length).status_code == 201


def test_a_request_cannot_choose_the_admin_role(client, session):
    response = register(client, role="admin")

    assert response.status_code == 422
    assert count_users(session) == 0
