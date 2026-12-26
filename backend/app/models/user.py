import uuid
from datetime import datetime

from sqlalchemy import String, DateTime, ForeignKey, Enum as SAEnum, Uuid, Boolean, Float
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
import enum


class UserRole(str, enum.Enum):
    citizen = "citizen"
    collector = "collector"
    admin = "admin"


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    username: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(SAEnum(UserRole), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    zone_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("zones.id"), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    zone = relationship("Zone", back_populates="users")
    reminders = relationship("Reminder", back_populates="user")
    service_requests = relationship("ServiceRequest", back_populates="customer", foreign_keys="ServiceRequest.customer_id")
    accepted_requests = relationship("ServiceRequest", back_populates="picker", foreign_keys="ServiceRequest.accepted_by")
    subscription = relationship("UserSubscription", back_populates="user", uselist=False)
    assigned_zones = relationship("Zone", secondary="collector_zone_assignments", back_populates="collectors")
    accepted_batches = relationship("PickupBatch", back_populates="collector", foreign_keys="PickupBatch.accepted_by")
    batch_offers = relationship("BatchOffer", back_populates="collector")
    request_status_changes = relationship("RequestStatusHistory", back_populates="actor")
