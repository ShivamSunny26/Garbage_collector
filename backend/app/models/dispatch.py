import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Numeric,
    SmallInteger,
    String,
    Table,
    Text,
    Uuid,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class BatchStatus(str, enum.Enum):
    generated = "generated"
    offered = "offered"
    accepted = "accepted"
    in_progress = "in_progress"
    completed = "completed"
    partially_completed = "partially_completed"
    cancelled = "cancelled"
    expired = "expired"


class BatchOfferStatus(str, enum.Enum):
    pending = "pending"
    accepted = "accepted"
    rejected = "rejected"
    expired = "expired"
    cancelled = "cancelled"


class BatchRequestStatus(str, enum.Enum):
    assigned = "assigned"
    collecting = "collecting"
    completed = "completed"
    missed = "missed"
    cancelled = "cancelled"


collector_zone_assignments = Table(
    "collector_zone_assignments",
    Base.metadata,
    Column("collector_id", Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("zone_id", Uuid, ForeignKey("zones.id", ondelete="CASCADE"), primary_key=True),
    Column("assigned_at", DateTime, nullable=False, default=datetime.utcnow),
)


class PickupBatch(Base):
    __tablename__ = "pickup_batches"
    __table_args__ = (
        CheckConstraint("max_requests >= 1 AND max_requests <= 5", name="ck_batch_max_requests"),
        CheckConstraint("max_distance_km > 0 AND max_distance_km <= 2", name="ck_batch_max_distance"),
        CheckConstraint("pickup_at >= created_at AND pickup_at <= created_at + INTERVAL '30 minutes'", name="ck_batch_pickup_window"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    zone_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("zones.id"), nullable=False, index=True)
    status: Mapped[BatchStatus] = mapped_column(
        SAEnum(BatchStatus, name="batch_status"),
        nullable=False,
        default=BatchStatus.generated,
    )
    pickup_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    max_requests: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=5)
    max_distance_km: Mapped[float] = mapped_column(Numeric(4, 2), nullable=False, default=2.0)
    accepted_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"), nullable=True)
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)

    zone = relationship("Zone", back_populates="pickup_batches")
    collector = relationship("User", back_populates="accepted_batches", foreign_keys=[accepted_by])
    request_links = relationship("PickupBatchRequest", back_populates="batch", cascade="all, delete-orphan")
    offers = relationship("BatchOffer", back_populates="batch", cascade="all, delete-orphan")


class PickupBatchRequest(Base):
    __tablename__ = "pickup_batch_requests"
    __table_args__ = (
        Index(
            "uq_active_batch_request",
            "request_id",
            unique=True,
            postgresql_where=text("removed_at IS NULL"),
        ),
    )

    batch_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("pickup_batches.id", ondelete="CASCADE"), primary_key=True
    )
    request_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("service_requests.id", ondelete="RESTRICT"), primary_key=True
    )
    status: Mapped[BatchRequestStatus] = mapped_column(
        SAEnum(BatchRequestStatus, name="batch_request_status"),
        nullable=False,
        default=BatchRequestStatus.assigned,
    )
    removed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)

    batch = relationship("PickupBatch", back_populates="request_links")
    service_request = relationship("ServiceRequest", back_populates="batch_memberships")


class BatchOffer(Base):
    __tablename__ = "batch_offers"
    __table_args__ = (
        Index(
            "uq_pending_offer_per_batch",
            "batch_id",
            unique=True,
            postgresql_where=text("status = 'pending'"),
        ),
        Index(
            "uq_accepted_offer_per_batch",
            "batch_id",
            unique=True,
            postgresql_where=text("status = 'accepted'"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    batch_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("pickup_batches.id", ondelete="CASCADE"), nullable=False, index=True
    )
    collector_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[BatchOfferStatus] = mapped_column(
        SAEnum(BatchOfferStatus, name="batch_offer_status"),
        nullable=False,
        default=BatchOfferStatus.pending,
    )
    offered_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)

    batch = relationship("PickupBatch", back_populates="offers")
    collector = relationship("User", back_populates="batch_offers")


class RequestStatusHistory(Base):
    __tablename__ = "request_status_history"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    request_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("service_requests.id", ondelete="CASCADE"), nullable=False, index=True
    )
    old_status: Mapped[str | None] = mapped_column(String(40), nullable=True)
    new_status: Mapped[str] = mapped_column(String(40), nullable=False)
    changed_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"), nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)

    service_request = relationship("ServiceRequest", back_populates="status_history")
    actor = relationship("User", back_populates="request_status_changes")
