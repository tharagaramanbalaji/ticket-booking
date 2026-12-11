"""Create the admin account from environment variables: python -m app.auth.seed_admin"""

from pydantic import ValidationError, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import select

from app.auth.models import User, UserRole
from app.auth.schemas import NewPassword, NormalizedEmail, PersonName
from app.core.config import ENV_FILE
from app.core.database import SessionLocal
from app.core.security import hash_password


class AdminSettings(BaseSettings):
    """Kept apart from the main settings because the API never needs these values."""

    model_config = SettingsConfigDict(
        env_file=ENV_FILE, env_prefix="ADMIN_", extra="ignore", hide_input_in_errors=True
    )

    name: PersonName
    email: NormalizedEmail
    password: NewPassword

    @field_validator("password")
    @classmethod
    def reject_placeholder(cls, password: str) -> str:
        if password == "change-me":
            raise ValueError("replace the placeholder from .env.example")
        return password


def main() -> None:
    try:
        settings = AdminSettings()
    except ValidationError as error:
        problems = "\n".join(
            f"  ADMIN_{str(item['loc'][0]).upper()}: {item['msg']}" for item in error.errors()
        )
        raise SystemExit(f"Cannot create the admin account:\n{problems}") from None

    with SessionLocal() as session:
        existing = session.scalar(select(User).where(User.email == settings.email))
        if existing is None:
            session.add(
                User(
                    name=settings.name,
                    email=settings.email,
                    password_hash=hash_password(settings.password),
                    role=UserRole.ADMIN,
                )
            )
            session.commit()
            print("Admin account created.")
        elif existing.role is UserRole.ADMIN:
            print("Admin account already exists. Nothing was changed.")
        else:
            # Promoting this account would give its current owner admin access.
            raise SystemExit("Cannot create the admin account: ADMIN_EMAIL belongs to a customer.")


if __name__ == "__main__":
    main()
