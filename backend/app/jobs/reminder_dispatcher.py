from app.database import async_session
from app.services.reminder_service import dispatch_reminders, send_pending_reminders


async def reminder_job():
    async with async_session() as db:
        dispatched = await dispatch_reminders(db)
        sent = await send_pending_reminders(db)
        print(f"[reminder_job] Dispatched {dispatched} reminders, sent {sent}")
