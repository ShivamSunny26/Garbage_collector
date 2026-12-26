from __future__ import annotations

import asyncio
from datetime import datetime, timedelta

from geoalchemy2.elements import WKTElement
from sqlalchemy import select, text

import app.models  # noqa: F401 - register all SQLAlchemy models
from app.auth.jwt import hash_password
from app.database import async_session, engine
from app.models.service_request import RequestStatus, ServiceRequest
from app.models.user import User, UserRole
from app.models.zone import Zone
from app.services.dispatch_service import generate_pickup_batches


TEST_DATABASE_NAME = "ecocollect_test"
TEST_PASSWORD = "TestPass123!"
ZONE_NAME = "Test Zone - EcoCollect"


async def seed() -> None:
    async with async_session() as db:
        connected_database = await db.scalar(text("SELECT current_database()"))
        if connected_database != TEST_DATABASE_NAME:
            raise RuntimeError(
                f"Refusing to seed database '{connected_database}'. "
                f"Set DATABASE_URL to the dedicated '{TEST_DATABASE_NAME}' database first."
            )

        existing = await db.execute(
            select(User.id).where(User.email == "citizen01@ecocollect.test")
        )
        if existing.scalar_one_or_none():
            print("Fake test data already exists. Reset the test database before reseeding.")
            return

        # Synthetic polygon around a neutral test coordinate (12.0, 77.0).
        boundary = WKTElement(
            "POLYGON((76.95 11.95, 77.05 11.95, 77.05 12.05, "
            "76.95 12.05, 76.95 11.95))",
            srid=4326,
        )
        zone = Zone(
            name=ZONE_NAME,
            city="Test City",
            is_active=True,
            center_lat=12.0,
            center_lng=77.0,
            boundary=boundary,
        )
        db.add(zone)
        await db.flush()

        for index in range(1, 3):
            collector = User(
                username=f"test_collector_{index}",
                email=f"collector{index:02d}@ecocollect.test",
                hashed_password=hash_password(TEST_PASSWORD),
                role=UserRole.collector,
                phone=f"900000000{index}",
                zone_id=zone.id,
                is_active=True,
                latitude=12.0 + (index * 0.001),
                longitude=77.0,
            )
            collector.assigned_zones.append(zone)
            db.add(collector)

        citizens = []
        for index in range(1, 8):
            citizen = User(
                username=f"test_citizen_{index}",
                email=f"citizen{index:02d}@ecocollect.test",
                hashed_password=hash_password(TEST_PASSWORD),
                role=UserRole.citizen,
                phone=f"911111111{index}",
                latitude=12.0,
                longitude=77.0,
                is_active=True,
            )
            citizens.append(citizen)
            db.add(citizen)

        await db.flush()

        now = datetime.utcnow()
        for index, citizen in enumerate(citizens, start=1):
            db.add(
                ServiceRequest(
                    customer_id=citizen.id,
                    zone_id=zone.id,
                    status=RequestStatus.pending,
                    latitude=12.0 + (index * 0.0002),
                    longitude=77.0,
                    address=f"Fake pickup address {index}, Test Zone",
                    waste_type="dry" if index % 2 else "wet",
                    notes=f"Synthetic test request {index}",
                    sla_minutes=60,
                    expires_at=now + timedelta(minutes=60),
                    created_at=now + timedelta(seconds=index),
                )
            )

        await db.flush()
        batch_ids = await generate_pickup_batches(db, now=now)
        await db.commit()

        print("EcoCollect fake test data created.")
        print(f"Database: {connected_database}")
        print(f"Zone: {ZONE_NAME}")
        print("Collectors: collector01@ecocollect.test, collector02@ecocollect.test")
        print("Citizens: citizen01@ecocollect.test through citizen07@ecocollect.test")
        print(f"Pickup requests: {len(citizens)}")
        print(f"Generated batches: {len(batch_ids)} (expected: 2, with 5 and 2 requests)")
        print(f"Login password for all seeded users: {TEST_PASSWORD}")
        print("These credentials are test-only; never reuse them outside this local database.")


async def main() -> None:
    try:
        await seed()
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
