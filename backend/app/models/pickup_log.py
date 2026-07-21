import uuid
from datetime import datetime, date

from sqlalchemy import String, DateTime, ForeignKey, Date, Enum as SAEnum, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
import enum


class PickupStatus(str, enum.Enum):
    scheduled = "scheduled"
    completed = "completed"
    missed = "missed"


class PickupLog(Base):
    __tablename__ = "pickup_logs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    zone_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("zones.id"), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    waste_type: Mapped[str] = mapped_column(String(50), nullable=False)
    time_window_start: Mapped[str] = mapped_column(String(5), nullable=False)
    time_window_end: Mapped[str] = mapped_column(String(5), nullable=False)
    status: Mapped[PickupStatus] = mapped_column(SAEnum(PickupStatus), default=PickupStatus.scheduled)
    completed_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    zone = relationship("Zone", back_populates="pickup_logs")
    reminders = relationship("Reminder", back_populates="pickup_log")
