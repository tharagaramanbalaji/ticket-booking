import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, EmailStr, Field

from app.auth.models import UserRole
from app.core.schemas import RequestModel, RequiredText, ResponseModel

# Lowercased so that one person cannot register the same address twice.
NormalizedEmail = Annotated[EmailStr, AfterValidator(str.lower)]
PersonName = Annotated[RequiredText, Field(max_length=100)]
NewPassword = Annotated[str, Field(min_length=8, max_length=128)]


class RegisterRequest(RequestModel):
    name: PersonName
    email: NormalizedEmail
    password: NewPassword


class LoginRequest(RequestModel):
    email: NormalizedEmail
    # The limit stops very long values from being hashed. No valid password is longer.
    password: Annotated[str, Field(max_length=128)]


class UserResponse(ResponseModel):
    id: uuid.UUID
    name: str
    email: str
    role: UserRole
    created_at: datetime


class LoginResponse(ResponseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserResponse
