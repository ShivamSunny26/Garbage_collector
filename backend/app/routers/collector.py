import uuid
from datetime import date, datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.auth.dependencies import get_collector_user
from app.models.user import User
from app.models.pickup_log import PickupLog, PickupStatus
from app.schemas.pickup_log import PickupLogOut, PickupLogComplete

router = APIRouter(prefix="/collector", tags=["collector"])


@router.get("/pickups", response_model=list[PickupLogOut])
async def today_pickups(
    current_user: User = Depends(get_collector_user),
    db: AsyncSession = Depends(get_db),
):
    if not current_user.zone_id:
        return []
    today = date.today()
    result = await db.execute(
        select(PickupLog).where(
            PickupLog.zone_id == current_user.zone_id,
            PickupLog.date == today,
        ).order_by(PickupLog.time_window_start)
    )
    return [PickupLogOut.model_validate(row) for row in result.scalars()]


@router.post("/pickups/complete")
async def complete_pickup(
    body: PickupLogComplete,
    current_user: User = Depends(get_collector_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(PickupLog).where(
            PickupLog.id == uuid.UUID(body.pickup_log_id),
            PickupLog.zone_id == current_user.zone_id,
        )
    )
    log = result.scalar_one_or_none()
    if not log:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pickup log not found in your zone")
    if log.status == PickupStatus.completed:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Pickup already completed")
    log.status = PickupStatus.completed
    log.completed_by = current_user.id
    log.completed_at = datetime.utcnow()
    await db.commit()
    return {"message": "Pickup marked complete", "pickup_log": PickupLogOut.model_validate(log)}
