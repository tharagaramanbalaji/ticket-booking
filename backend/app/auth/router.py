from fastapi import APIRouter

from app.auth import service
from app.auth.models import User
from app.auth.schemas import LoginRequest, LoginResponse, RegisterRequest, UserResponse
from app.core.dependencies import DatabaseSession
from app.core.security import access_token_lifetime, create_access_token

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", status_code=201, response_model=UserResponse)
def register(data: RegisterRequest, session: DatabaseSession) -> User:
    return service.register_customer(session, data)


@router.post("/login")
def login(data: LoginRequest, session: DatabaseSession) -> LoginResponse:
    user = service.authenticate(session, data)
    return LoginResponse(
        access_token=create_access_token(user.id),
        expires_in=int(access_token_lifetime().total_seconds()),
        user=UserResponse.model_validate(user),
    )
