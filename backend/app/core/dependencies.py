from app.auth.models import User


def get_current_user() -> User:
    raise NotImplementedError


def require_admin() -> User:
    raise NotImplementedError
