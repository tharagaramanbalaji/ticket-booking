from typing import Any

from fastapi import FastAPI


class AppError(Exception):
    """A business rule failure that is safe to show to the client."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        details: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details or {}


def register_error_handlers(app: FastAPI) -> None:
    pass
