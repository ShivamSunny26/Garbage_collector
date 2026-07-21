from datetime import datetime, timedelta, date, time

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, UserRole
from app.models.pickup_log import PickupLog, PickupStatus
from app.models.reminder import Reminder, ReminderChannel, ReminderStatus
from app.clients import insert_one, COLLECTION_REMINDER_LOGS


async def dispatch_reminders(db: AsyncSession) -> int:
    today = date.today()
    now = datetime.utcnow()
    one_hour_later = (now + timedelta(hours=1)).time()

    result = await db.execute(
        select(PickupLog).where(
            PickupLog.date == today,
            PickupLog.status == PickupStatus.scheduled,
        )
    )
    upcoming_pickups = result.scalars().all()

    count = 0
    for pickup in upcoming_pickups:
        start_parts = pickup.time_window_start.split(":")
        start_time = time(int(start_parts[0]), int(start_parts[1]))

        if not (now.time() <= start_time <= one_hour_later.replace(hour=one_hour_later.hour)):
            continue

        users_result = await db.execute(
            select(User).where(
                User.zone_id == pickup.zone_id,
                User.role == UserRole.citizen,
            )
        )
        users = users_result.scalars().all()

        for user in users:
            existing = await db.execute(
                select(Reminder).where(
                    Reminder.user_id == user.id,
                    Reminder.pickup_log_id == pickup.id,
                )
            )
            if existing.scalar_one_or_none():
                continue

            reminder = Reminder(
                user_id=user.id,
                pickup_log_id=pickup.id,
                channel=ReminderChannel.email,
                status=ReminderStatus.pending,
            )
            db.add(reminder)
            await insert_one(COLLECTION_REMINDER_LOGS, {
                "user_id": str(user.id),
                "user_email": user.email,
                "pickup_log_id": str(pickup.id),
                "zone_id": str(pickup.zone_id),
                "waste_type": pickup.waste_type,
                "time_window": f"{pickup.time_window_start}-{pickup.time_window_end}",
                "channel": "email",
                "status": "pending",
                "created_at": datetime.utcnow().isoformat(),
            })
            count += 1

    await db.commit()
    return count


async def send_pending_reminders(db: AsyncSession) -> int:
    result = await db.execute(
        select(Reminder).where(Reminder.status == ReminderStatus.pending)
    )
    reminders = result.scalars().all()

    count = 0
    for reminder in reminders:
        try:
            reminder.status = ReminderStatus.sent
            reminder.sent_at = datetime.utcnow()
            count += 1
            await insert_one(COLLECTION_REMINDER_LOGS, {
                "reminder_id": str(reminder.id),
                "user_id": str(reminder.user_id),
                "pickup_log_id": str(reminder.pickup_log_id),
                "channel": reminder.channel.value,
                "status": "sent",
                "sent_at": datetime.utcnow().isoformat(),
            })
        except Exception:
            reminder.status = ReminderStatus.failed
            await insert_one(COLLECTION_REMINDER_LOGS, {
                "reminder_id": str(reminder.id),
                "status": "failed",
                "error": str(Exception),
            })

    await db.commit()
    return count
