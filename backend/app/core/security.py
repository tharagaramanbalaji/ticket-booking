import uuid
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from app.core.config import get_settings

JWT_ALGORITHM = "HS256"

# The library's defaults follow the recommended Argon2id parameters.
_password_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _password_hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False


def access_token_lifetime() -> timedelta:
    return timedelta(minutes=get_settings().access_token_expire_minutes)


def create_access_token(user_id: uuid.UUID) -> str:
    # The role is left out because it can change while the token is still valid.
    now = datetime.now(UTC)
    claims = {"sub": str(user_id), "iat": now, "exp": now + access_token_lifetime()}
    key = get_settings().jwt_secret_key.get_secret_value()
    return jwt.encode(claims, key, algorithm=JWT_ALGORITHM)


def read_access_token(token: str) -> uuid.UUID | None:
    """Return the user ID from a valid token, or None if the token cannot be trusted."""
    key = get_settings().jwt_secret_key.get_secret_value()
    try:
        # Naming the algorithm stops a token from choosing its own, such as "none".
        claims = jwt.decode(
            token, key, algorithms=[JWT_ALGORITHM], options={"require": ["sub", "exp"]}
        )
        return uuid.UUID(claims["sub"])
    except (jwt.InvalidTokenError, ValueError):
        return None
