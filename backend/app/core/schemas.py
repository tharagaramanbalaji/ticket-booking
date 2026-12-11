from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints

# Trimmed, not blank, and without the null character, which PostgreSQL cannot store.
RequiredText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, pattern=r"^[^\x00]*$")
]


class RequestModel(BaseModel):
    """Rejects unknown fields, so a client cannot believe it set something it may not."""

    model_config = ConfigDict(extra="forbid")


class ResponseModel(BaseModel):
    """Can be built directly from a database model."""

    model_config = ConfigDict(from_attributes=True)
