from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.models import User, UserRole
from app.auth.schemas import RegisterRequest
from app.core.errors import AppError
from app.core.security import hash_password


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
