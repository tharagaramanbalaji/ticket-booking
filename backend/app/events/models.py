import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Numeric, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Event(Base):
    __tablename__ = "events"
    # Services check these rules first. The database is the last line of defence.
    __table_args__ = (
        CheckConstraint("ticket_price >= 0", name="ticket_price_not_negative"),
        CheckConstraint(
            "available_seats >= 0 AND available_seats <= total_seats",
            name="available_seats_within_total",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    event_code: Mapped[str] = mapped_column(String(50), unique=True)
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    venue: Mapped[str] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(String(50), index=True)
    start_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    timezone: Mapped[str] = mapped_column(String(64))
    ticket_price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    total_seats: Mapped[int]
    available_seats: Mapped[int]
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    sections: Mapped[list["EventSection"]] = relationship(
        back_populates="event",
        order_by="EventSection.sort_order",
        cascade="all, delete-orphan",
    )


class EventSection(Base):
    __tablename__ = "event_sections"
    __table_args__ = (
        CheckConstraint("ticket_price >= 0", name="ticket_price_not_negative"),
        CheckConstraint(
            "available_seats >= 0 AND available_seats <= total_seats",
            name="available_seats_within_total",
        ),
        UniqueConstraint("event_id", "name", name="event_sections_event_name"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    event_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(80))
    ticket_price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    total_seats: Mapped[int]
    available_seats: Mapped[int]
    sort_order: Mapped[int]

    event: Mapped[Event] = relationship(back_populates="sections")
