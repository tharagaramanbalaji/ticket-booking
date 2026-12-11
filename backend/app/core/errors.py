from collections.abc import Mapping
from http import HTTPStatus
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

# Codes and messages for errors raised by the framework rather than by our services.
FRAMEWORK_ERRORS = {
    404: ("NOT_FOUND", "The requested URL does not exist."),
    405: ("METHOD_NOT_ALLOWED", "This URL does not support that method."),
}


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
    """Make every error response use the same JSON structure."""
    app.add_exception_handler(AppError, _handle_app_error)
    app.add_exception_handler(RequestValidationError, _handle_validation_error)
    app.add_exception_handler(HTTPException, _handle_http_exception)
    app.add_exception_handler(Exception, _handle_unexpected_error)


def _error_response(
    status_code: int,
    code: str,
    message: str,
    details: dict[str, Any] | None = None,
    headers: Mapping[str, str] | None = None,
) -> JSONResponse:
    content = {"error": {"code": code, "message": message, "details": details or {}}}
    return JSONResponse(content, status_code=status_code, headers=headers)


def _handle_app_error(request: Request, error: AppError) -> JSONResponse:
    # HTTP requires a 401 response to say which authentication method to use.
    headers = {"WWW-Authenticate": "Bearer"} if error.status_code == 401 else None
    return _error_response(error.status_code, error.code, error.message, error.details, headers)


def _handle_validation_error(request: Request, error: RequestValidationError) -> JSONResponse:
    # Pydantic also reports the rejected input. It is left out because it can be a password.
    fields = [
        {"field": ".".join(str(part) for part in item["loc"]), "message": item["msg"]}
        for item in error.errors()
    ]
    return _error_response(
        422, "VALIDATION_ERROR", "Some of the submitted values are invalid.", {"fields": fields}
    )


def _handle_http_exception(request: Request, error: HTTPException) -> JSONResponse:
    fallback = (HTTPStatus(error.status_code).name, error.detail)
    code, message = FRAMEWORK_ERRORS.get(error.status_code, fallback)
    return _error_response(error.status_code, code, message, headers=error.headers)


def _handle_unexpected_error(request: Request, error: Exception) -> JSONResponse:
    # Starlette re-raises the error after this response, so the server still logs it.
    return _error_response(500, "INTERNAL_ERROR", "Something went wrong. Please try again later.")
