import uuid
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.pickup_schedule import PickupSchedule
from app.models.pickup_log import PickupLog, PickupStatus


async def generate_pickup_logs_for_date(db: AsyncSession, target_date: date | None = None) -> int:
    if target_date is None:
        target_date = date.today()
    day_of_week = target_date.weekday()

    result = await db.execute(
        select(PickupSchedule).where(PickupSchedule.day_of_week == day_of_week)
    )
    schedules = result.scalars().all()

    count = 0
    for schedule in schedules:
        existing = await db.execute(
            select(PickupLog).where(
                PickupLog.zone_id == schedule.zone_id,
                PickupLog.date == target_date,
                PickupLog.waste_type == schedule.waste_type,
            )
        )
        if existing.scalar_one_or_none():
            continue

        log = PickupLog(
            zone_id=schedule.zone_id,
            date=target_date,
            waste_type=schedule.waste_type,
            time_window_start=schedule.time_window_start,
            time_window_end=schedule.time_window_end,
            status=PickupStatus.scheduled,
        )
        db.add(log)
        count += 1

    await db.commit()
    return count


async def mark_missed_pickups(db: AsyncSession, target_date: date | None = None) -> int:
    if target_date is None:
        target_date = date.today()
    result = await db.execute(
        select(PickupLog).where(
            PickupLog.date == target_date,
            PickupLog.status == PickupStatus.scheduled,
        )
    )
    logs = result.scalars().all()
    count = 0
    for log in logs:
        log.status = PickupStatus.missed
        count += 1
    await db.commit()
    return count
