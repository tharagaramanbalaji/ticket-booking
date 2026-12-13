from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth.router import router as auth_router
from app.bookings.router import router as bookings_router
from app.core.config import Settings, get_settings
from app.core.errors import register_error_handlers
from app.events.router import router as events_router


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build the FastAPI application, enabling CORS only when CORS_ORIGINS is set."""
    resolved = settings or get_settings()
    application = FastAPI(title="Event Ticket Booking API")

    origins = resolved.cors_origin_list
    if origins:
        application.add_middleware(
            CORSMiddleware,
            allow_origins=origins,
            allow_credentials=False,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    register_error_handlers(application)
    application.include_router(auth_router)
    application.include_router(events_router)
    application.include_router(bookings_router)

    @application.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return application


app = create_app()
