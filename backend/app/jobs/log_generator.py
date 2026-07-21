from datetime import date, timedelta

from app.database import async_session
from app.services.schedule_service import generate_pickup_logs_for_date, mark_missed_pickups


async def nightly_job():
    async with async_session() as db:
        tomorrow = date.today() + timedelta(days=1)
        created = await generate_pickup_logs_for_date(db, target_date=tomorrow)
        missed = await mark_missed_pickups(db)
        print(f"[nightly_job] Created {created} pickup logs for {tomorrow}, marked {missed} as missed")
