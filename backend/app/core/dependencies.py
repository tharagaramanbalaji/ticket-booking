from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.auth.models import User, UserRole
from app.core.database import get_session
from app.core.errors import AppError
from app.core.security import read_access_token

DatabaseSession = Annotated[Session, Depends(get_session)]

# auto_error is off so that a missing token produces our own error format.
_bearer = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    session: DatabaseSession,
) -> User:
    """Load the user on every request, so deactivation and role changes apply immediately."""
    user_id = read_access_token(credentials.credentials) if credentials else None
    user = session.get(User, user_id) if user_id else None
    if user is None or not user.is_active:
        raise AppError(401, "NOT_AUTHENTICATED", "Please log in to continue.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_admin(user: CurrentUser) -> User:
    if user.role is not UserRole.ADMIN:
        raise AppError(403, "FORBIDDEN", "You do not have permission to do this.")
    return user


def require_customer(user: CurrentUser) -> User:
    """Booking is for customers. Admins manage events but do not buy tickets."""
    if user.role is not UserRole.CUSTOMER:
        raise AppError(403, "FORBIDDEN", "You do not have permission to do this.")
    return user


CurrentCustomer = Annotated[User, Depends(require_customer)]
