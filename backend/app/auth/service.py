from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.models import User, UserRole
from app.auth.schemas import LoginRequest, RegisterRequest
from app.core.errors import AppError
from app.core.security import hash_password, verify_password

# Checked when an email is unknown, so that login takes as long as it does for a real account.
# Otherwise the response time would reveal which emails are registered.
_UNKNOWN_USER_HASH = hash_password("no account uses this password")


def register_customer(session: Session, data: RegisterRequest) -> User:
    user = User(
        name=data.name,
        email=data.email,
        password_hash=hash_password(data.password),
        role=UserRole.CUSTOMER,
    )
    session.add(user)
    try:
        session.commit()
    except IntegrityError as error:
        # The database decides whether an email is taken. Checking first would let two
        # simultaneous registrations both pass.
        if error.orig.diag.constraint_name != "uq_users_email":
            raise
        raise AppError(
            409, "EMAIL_ALREADY_REGISTERED", "An account with this email already exists."
        ) from error
    return user


def authenticate(session: Session, data: LoginRequest) -> User:
    user = session.scalar(select(User).where(User.email == data.email))
    password_hash = user.password_hash if user else _UNKNOWN_USER_HASH
    password_is_correct = verify_password(data.password, password_hash)

    # One error for every case, so the response does not reveal whether an account exists.
    if user is None or not password_is_correct or not user.is_active:
        raise AppError(401, "INVALID_CREDENTIALS", "The email or password is incorrect.")
    return user
