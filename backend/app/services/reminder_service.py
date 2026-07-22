import smtplib
from datetime import datetime, timedelta, date, time
from email.mime.text import MIMEText

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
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
        select(Reminder)
        .options(selectinload(Reminder.user), selectinload(Reminder.pickup_log))
        .where(Reminder.status == ReminderStatus.pending)
    )
    reminders = result.scalars().all()

    if not reminders:
        return 0

    count = 0
    for reminder in reminders:
        user = reminder.user
        pickup = reminder.pickup_log
        if not user or not pickup:
            continue

        try:
            msg = MIMEText(
                f"Hello {user.username},\n\n"
                f"This is a reminder that your {pickup.waste_type} waste pickup "
                f"is scheduled today ({pickup.date}) between "
                f"{pickup.time_window_start} and {pickup.time_window_end}.\n\n"
                f"Please place your waste out on time.\n\n"
                f"Thank you,\nGarbage Collector Team"
            )
            msg["Subject"] = f"Waste Pickup Reminder - {pickup.date}"
            msg["From"] = settings.REMINDER_FROM_EMAIL
            msg["To"] = user.email

            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
                server.starttls()
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.send_message(msg)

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
        except Exception as e:
            reminder.status = ReminderStatus.failed
            await insert_one(COLLECTION_REMINDER_LOGS, {
                "reminder_id": str(reminder.id),
                "status": "failed",
                "error": str(e),
            })

    await db.commit()
    return count
