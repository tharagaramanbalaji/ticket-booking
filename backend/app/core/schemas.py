from datetime import UTC, datetime
from typing import Annotated

from pydantic import AfterValidator, AwareDatetime, BaseModel, ConfigDict, StringConstraints

# Trimmed, not blank, and without the null character, which PostgreSQL cannot store.
RequiredText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, pattern=r"^[^\x00]*$")
]


def _to_utc(moment: datetime) -> datetime:
    try:
        return moment.astimezone(UTC)
    except OverflowError:
        raise ValueError("The date is out of range") from None


# The offset is required, because a time without one does not identify a moment.
UtcDatetime = Annotated[AwareDatetime, AfterValidator(_to_utc)]


class RequestModel(BaseModel):
    """Rejects unknown fields, so a client cannot believe it set something it may not."""

    model_config = ConfigDict(extra="forbid")


class ResponseModel(BaseModel):
    """Can be built directly from a database model."""

    model_config = ConfigDict(from_attributes=True)
