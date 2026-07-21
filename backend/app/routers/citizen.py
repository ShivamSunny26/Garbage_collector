from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.auth.dependencies import get_citizen_user
from app.models.user import User
from app.models.pickup_log import PickupLog
from app.models.reminder import Reminder, ReminderStatus
from app.schemas.pickup_log import PickupLogOut
from app.schemas.reminder import ReminderPrefUpdate

router = APIRouter(prefix="/citizen", tags=["citizen"])


@router.get("/pickups", response_model=list[PickupLogOut])
async def upcoming_pickups(
    days: int = 7,
    current_user: User = Depends(get_citizen_user),
    db: AsyncSession = Depends(get_db),
):
    if not current_user.zone_id:
        return []
    today = date.today()
    end = today + timedelta(days=days)
    result = await db.execute(
        select(PickupLog).where(
            PickupLog.zone_id == current_user.zone_id,
            PickupLog.date >= today,
            PickupLog.date <= end,
        ).order_by(PickupLog.date)
    )
    return [PickupLogOut.model_validate(row) for row in result.scalars()]


@router.get("/reminder-prefs")
async def get_reminder_prefs(
    current_user: User = Depends(get_citizen_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Reminder).where(
            Reminder.user_id == current_user.id,
            Reminder.status == ReminderStatus.pending,
        )
    )
    reminders = result.scalars().all()
    return {"reminders_enabled": True, "pending_count": len(reminders)}


@router.put("/reminder-prefs")
async def update_reminder_prefs(
    body: ReminderPrefUpdate,
    current_user: User = Depends(get_citizen_user),
):
    return {"reminders_enabled": body.reminders_enabled}
