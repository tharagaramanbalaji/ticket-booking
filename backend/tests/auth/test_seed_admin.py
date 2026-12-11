import pytest
from sqlalchemy import select

from app.auth.models import User, UserRole
from app.auth.seed_admin import main

ADMIN = {
    "ADMIN_NAME": "Event Admin",
    "ADMIN_EMAIL": "Admin@Example.com",
    "ADMIN_PASSWORD": "a long admin password",
}


@pytest.fixture(autouse=True)
def admin_environment(monkeypatch):
    for name, value in ADMIN.items():
        monkeypatch.setenv(name, value)


def log_in(client, password):
    credentials = {"email": ADMIN["ADMIN_EMAIL"], "password": password}
    return client.post("/api/auth/login", json=credentials)


def test_the_seeded_admin_can_log_in(client):
    main()

    response = log_in(client, ADMIN["ADMIN_PASSWORD"])

    assert response.status_code == 200
    assert response.json()["user"]["role"] == "admin"


def test_seeding_again_keeps_the_existing_admin_and_password(client, session, monkeypatch):
    main()
    monkeypatch.setenv("ADMIN_PASSWORD", "a different password")

    main()

    assert len(session.scalars(select(User)).all()) == 1
    assert log_in(client, ADMIN["ADMIN_PASSWORD"]).status_code == 200


def test_a_customer_is_never_turned_into_an_admin(create_user, session):
    customer = create_user(email="admin@example.com")

    with pytest.raises(SystemExit, match="belongs to a customer"):
        main()

    session.refresh(customer)
    assert customer.role is UserRole.CUSTOMER


@pytest.mark.parametrize("password", ["change-me", "short", "a" * 129])
def test_unsafe_admin_passwords_are_rejected(session, monkeypatch, password):
    monkeypatch.setenv("ADMIN_PASSWORD", password)

    with pytest.raises(SystemExit, match="ADMIN_PASSWORD") as error:
        main()

    assert password not in str(error.value)
    assert session.scalars(select(User)).all() == []
