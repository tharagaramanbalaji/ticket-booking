from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_health_reports_that_the_api_is_running(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_cors_allows_configured_frontend_origin():
    app = create_app(
        Settings(
            database_url="postgresql+psycopg://localhost/example",
            jwt_secret_key="k" * 32,
            cors_origins="https://sabha.vercel.app/",
        )
    )
    cors_client = TestClient(app)

    allowed = cors_client.options(
        "/api/health",
        headers={
            "Origin": "https://sabha.vercel.app",
            "Access-Control-Request-Method": "GET",
        },
    )
    blocked = cors_client.options(
        "/api/health",
        headers={
            "Origin": "https://other.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert allowed.status_code == 200
    assert allowed.headers.get("access-control-allow-origin") == "https://sabha.vercel.app"
    assert "access-control-allow-origin" not in blocked.headers
