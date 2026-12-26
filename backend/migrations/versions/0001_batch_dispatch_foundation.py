"""Adopt existing schema and add EcoCollect batch-dispatch tables.

Revision ID: 0001_batch_dispatch
Revises:
Create Date: 2026-12-26
"""
from alembic import op

from app.database import Base
import app.models  # noqa: F401 - register all SQLAlchemy models

revision = "0001_batch_dispatch"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Idempotently creates missing tables. Existing legacy tables are not altered.
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")
    Base.metadata.create_all(bind=op.get_bind(), checkfirst=True)


def downgrade() -> None:
    bind = op.get_bind()
    for table_name in (
        "request_status_history",
        "batch_offers",
        "pickup_batch_requests",
        "pickup_batches",
        "collector_zone_assignments",
    ):
        Base.metadata.tables[table_name].drop(bind=bind, checkfirst=True)
