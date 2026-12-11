import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

from app.core.errors import AppError, register_error_handlers


class Credentials(BaseModel):
    password: str = Field(min_length=8)


@pytest.fixture
def error_client():
    """A small app whose routes fail in each way the real API can."""
    app = FastAPI()
    register_error_handlers(app)

    @app.get("/business-error")
    def business_error():
        raise AppError(409, "INSUFFICIENT_SEATS", "Only 1 seat is available.", {"available": 1})

    @app.post("/validated")
    def validated(credentials: Credentials):
        return {}

    @app.get("/crash")
    def crash():
        raise RuntimeError("database password is hunter2")

    # The test client normally re-raises server errors. Here we need the response.
    with TestClient(app, raise_server_exceptions=False) as client:
        yield client


def test_business_error_keeps_its_status_code_and_details(error_client):
    response = error_client.get("/business-error")

    assert response.status_code == 409
    assert response.json() == {
        "error": {
            "code": "INSUFFICIENT_SEATS",
            "message": "Only 1 seat is available.",
            "details": {"available": 1},
        }
    }


def test_invalid_input_names_the_field(error_client):
    response = error_client.post("/validated", json={"password": "short"})

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert [field["field"] for field in error["details"]["fields"]] == ["body.password"]


def test_invalid_input_does_not_repeat_the_submitted_value(error_client):
    response = error_client.post("/validated", json={"password": "s3cret"})

    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert "s3cret" not in response.text


def test_malformed_json_is_a_validation_error(error_client):
    response = error_client.post(
        "/validated", content="{not json", headers={"Content-Type": "application/json"}
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_wrong_method_keeps_the_allow_header(error_client):
    response = error_client.post("/business-error")

    assert response.status_code == 405
    assert response.headers["allow"] == "GET"
    assert response.json()["error"]["code"] == "METHOD_NOT_ALLOWED"


def test_unexpected_error_hides_internal_information(error_client):
    response = error_client.get("/crash")

    assert response.status_code == 500
    assert response.json() == {
        "error": {
            "code": "INTERNAL_ERROR",
            "message": "Something went wrong. Please try again later.",
            "details": {},
        }
    }


def test_the_api_uses_the_error_format_for_unknown_urls(client):
    response = client.get("/api/does-not-exist")

    assert response.status_code == 404
    assert response.json() == {
        "error": {
            "code": "NOT_FOUND",
            "message": "The requested URL does not exist.",
            "details": {},
        }
    }
