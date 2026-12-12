from fastapi import FastAPI

from app.auth.router import router as auth_router
from app.bookings.router import router as bookings_router
from app.core.errors import register_error_handlers
from app.events.router import router as events_router

app = FastAPI(title="Event Ticket Booking API")
register_error_handlers(app)
app.include_router(auth_router)
app.include_router(events_router)
app.include_router(bookings_router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
