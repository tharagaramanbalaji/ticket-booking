from fastapi import FastAPI

from app.core.errors import register_error_handlers

app = FastAPI(title="Event Ticket Booking API")
register_error_handlers(app)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
