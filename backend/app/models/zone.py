import uuid
from datetime import datetime

from sqlalchemy import String, DateTime, Uuid, Boolean, Float
from sqlalchemy.orm import Mapped, mapped_column, relationship
from geoalchemy2 import Geometry

from app.database import Base


class Zone(Base):
    __tablename__ = "zones"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    city: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    center_lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    center_lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    boundary: Mapped[any] = mapped_column(Geometry("POLYGON", srid=4326), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    users = relationship("User", back_populates="zone")
    schedules = relationship("PickupSchedule", back_populates="zone", cascade="all, delete-orphan")
    pickup_logs = relationship("PickupLog", back_populates="zone", cascade="all, delete-orphan")
    service_requests = relationship("ServiceRequest", back_populates="zone")
    collectors = relationship("User", secondary="collector_zone_assignments", back_populates="assigned_zones")
    pickup_batches = relationship("PickupBatch", back_populates="zone")
