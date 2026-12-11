import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

import jwt
import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.auth.models import User, UserRole
from app.core.config import get_settings
from app.core.dependencies import get_current_user, require_admin
from app.core.errors import register_error_handlers


@pytest.fixture
def protected_client(session):
    """A small app with one route for signed-in users and one for admins."""
    app = FastAPI()
    register_error_handlers(app)

    @app.get("/account")
    def account(user: Annotated[User, Depends(get_current_user)]):
        return {"id": str(user.id)}

    @app.get("/admin")
    def admin(user: Annotated[User, Depends(require_admin)]):
        return {"id": str(user.id)}

    with TestClient(app, raise_server_exceptions=False) as client:
        yield client


def make_token(subject, expires_in_minutes=30, key=None, algorithm="HS256"):
    claims = {
        "sub": str(subject),
        "exp": datetime.now(UTC) + timedelta(minutes=expires_in_minutes),
    }
    if key is None:
        key = get_settings().jwt_secret_key.get_secret_value()
    return jwt.encode(claims, key, algorithm=algorithm)


def get(client, path, token):
    return client.get(path, headers={"Authorization": f"Bearer {token}"})


def assert_not_authenticated(response):
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "NOT_AUTHENTICATED"
    assert response.headers["www-authenticate"] == "Bearer"


def test_a_valid_token_identifies_the_user(protected_client, create_user):
    user = create_user()

    response = get(protected_client, "/account", make_token(user.id))

    assert response.status_code == 200
    assert response.json() == {"id": str(user.id)}


@pytest.mark.parametrize(
    "headers",
    [{}, {"Authorization": "Bearer"}, {"Authorization": "Basic YTpi"}, {"Authorization": "x"}],
)
def test_requests_without_a_bearer_token_are_rejected(protected_client, headers):
    assert_not_authenticated(protected_client.get("/account", headers=headers))


def test_an_expired_token_is_rejected(protected_client, create_user):
    token = make_token(create_user().id, expires_in_minutes=-1)

    assert_not_authenticated(get(protected_client, "/account", token))


def test_a_token_without_an_expiry_is_rejected(protected_client, create_user):
    key = get_settings().jwt_secret_key.get_secret_value()
    token = jwt.encode({"sub": str(create_user().id)}, key, algorithm="HS256")

    assert_not_authenticated(get(protected_client, "/account", token))


def test_forged_tokens_are_rejected(protected_client, create_user):
    user = create_user()
    wrong_key = make_token(user.id, key="another-key-that-is-long-enough-to-use")
    unsigned = make_token(user.id, key="", algorithm="none")

    for token in (wrong_key, unsigned, "not-a-token"):
        assert_not_authenticated(get(protected_client, "/account", token))


@pytest.mark.parametrize("subject", [uuid.uuid4(), "not-a-uuid"])
def test_a_token_for_an_unknown_user_is_rejected(protected_client, subject):
    assert_not_authenticated(get(protected_client, "/account", make_token(subject)))


def test_deactivating_a_user_blocks_their_existing_token(protected_client, create_user, session):
    user = create_user()
    token = make_token(user.id)
    assert get(protected_client, "/account", token).status_code == 200

    user.is_active = False
    session.commit()

    assert_not_authenticated(get(protected_client, "/account", token))


def test_an_admin_can_use_admin_routes(protected_client, create_user):
    admin = create_user(role=UserRole.ADMIN)

    assert get(protected_client, "/admin", make_token(admin.id)).status_code == 200


def test_a_customer_cannot_use_admin_routes(protected_client, create_user):
    response = get(protected_client, "/admin", make_token(create_user().id))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"


def test_admin_routes_require_a_token(protected_client):
    assert_not_authenticated(protected_client.get("/admin"))


def test_a_role_change_applies_to_an_existing_token(protected_client, create_user, session):
    user = create_user(role=UserRole.ADMIN)
    token = make_token(user.id)
    assert get(protected_client, "/admin", token).status_code == 200

    user.role = UserRole.CUSTOMER
    session.commit()

    assert get(protected_client, "/admin", token).status_code == 403
