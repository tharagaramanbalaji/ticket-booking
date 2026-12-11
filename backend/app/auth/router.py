from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import service
from app.auth.models import User
from app.auth.schemas import RegisterRequest, UserResponse
from app.core.database import get_session

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", status_code=201, response_model=UserResponse)
def register(data: RegisterRequest, session: Annotated[Session, Depends(get_session)]) -> User:
    return service.register_customer(session, data)
