from alembic import context

# Importing the models registers their tables, so Alembic can compare them with the database.
from app.auth import models as auth_models  # noqa: F401
from app.bookings import models as booking_models  # noqa: F401
from app.core.database import Base, engine
from app.events import models as event_models  # noqa: F401

with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
