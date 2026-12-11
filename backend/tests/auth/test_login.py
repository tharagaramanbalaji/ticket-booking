import jwt
import pytest

# The password that the create_user fixture uses.
PASSWORD = "correct horse battery"


def log_in(client, email="asha@example.com", password=PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def test_a_user_can_log_in(client, create_user):
    user = create_user()

    response = log_in(client)

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 1800
    assert body["user"]["id"] == str(user.id)
    assert "password" not in response.text


def test_the_token_identifies_the_user_and_lasts_30_minutes(client, create_user):
    user = create_user()

    token = log_in(client).json()["access_token"]

    claims = jwt.decode(token, options={"verify_signature": False})
    assert claims["sub"] == str(user.id)
    assert claims["exp"] - claims["iat"] == 30 * 60
    # The role is left out because it can change while the token is still valid.
    assert set(claims) == {"sub", "iat", "exp"}


def test_login_ignores_email_case(client, create_user):
    create_user()

    assert log_in(client, email=" ASHA@Example.com ").status_code == 200


def test_a_registered_customer_can_log_in(client):
    client.post(
        "/api/auth/register",
        json={"name": "Ravi", "email": "ravi@example.com", "password": PASSWORD},
    )

    assert log_in(client, email="ravi@example.com").status_code == 200


@pytest.mark.parametrize(
    ("email", "password"),
    [
        ("asha@example.com", "the wrong password"),
        ("unknown@example.com", PASSWORD),
        ("inactive@example.com", PASSWORD),
    ],
)
def test_failed_logins_all_look_the_same(client, create_user, email, password):
    create_user()
    create_user(email="inactive@example.com", is_active=False)

    response = log_in(client, email, password)

    assert response.status_code == 401
    assert response.json() == {
        "error": {
            "code": "INVALID_CREDENTIALS",
            "message": "The email or password is incorrect.",
            "details": {},
        }
    }


def test_invalid_login_input_is_rejected(client):
    response = client.post("/api/auth/login", json={"email": "not-an-email"})

    assert response.status_code == 422
