import json
import uuid
from datetime import date, timedelta, datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case as sql_case, text as sa_text
from geoalchemy2.functions import ST_AsGeoJSON

from app.database import get_db
from app.auth.dependencies import get_admin_user
from app.models.user import User, UserRole
from app.models.zone import Zone
from app.models.pickup_schedule import PickupSchedule
from app.models.pickup_log import PickupLog, PickupStatus
from app.schemas.zone import ZoneCreate, ZoneUpdate, ZoneOut
from app.schemas.pickup_schedule import PickupScheduleCreate, PickupScheduleUpdate, PickupScheduleOut
from app.schemas.pickup_log import CompletionRateOut
from app.schemas.user import UserOut, UserUpdate
from app.clients import insert_one, COLLECTION_AUDIT_LOG, cache_get, cache_set

router = APIRouter(prefix="/admin", tags=["admin"])


async def _audit(action: str, entity: str, entity_id: str, admin_id: str, detail: str = ""):
    await insert_one(COLLECTION_AUDIT_LOG, {
        "action": action,
        "entity": entity,
        "entity_id": entity_id,
        "admin_id": admin_id,
        "detail": detail,
        "timestamp": datetime.utcnow().isoformat(),
    })


# ── User Management ──────────────────────────────────────────────────────


@router.get("/users", response_model=list[UserOut])
async def list_users(
    role: str | None = Query(None),
    is_active: bool | None = Query(None),
    admin_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(User).order_by(User.created_at.desc())
    if role:
        try:
            role_enum = UserRole(role)
            query = query.where(User.role == role_enum)
        except ValueError:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role")
    if is_active is not None:
        query = query.where(User.is_active == is_active)
    result = await db.execute(query)
    return [UserOut.model_validate(row) for row in result.scalars()]


@router.get("/users/{user_id}", response_model=UserOut)
async def get_user(user_id: uuid.UUID, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return UserOut.model_validate(user)


@router.put("/users/{user_id}", response_model=UserOut)
async def update_user(user_id: uuid.UUID, body: UserUpdate, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if body.username is not None:
        user.username = body.username
    if body.email is not None:
        user.email = body.email
    if body.role is not None:
        try:
            user.role = UserRole(body.role)
        except ValueError:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role")
    if body.phone is not None:
        user.phone = body.phone
    if body.zone_id is not None:
        user.zone_id = uuid.UUID(body.zone_id)
    if body.is_active is not None:
        user.is_active = body.is_active
    if body.latitude is not None:
        user.latitude = body.latitude
    if body.longitude is not None:
        user.longitude = body.longitude
    if body.photo_url is not None:
        user.photo_url = body.photo_url
    await db.commit()
    await db.refresh(user)
    await _audit("update", "user", str(user.id), str(admin_user.id))
    return UserOut.model_validate(user)


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(user_id: uuid.UUID, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if user.id == admin_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot delete yourself")
    await db.delete(user)
    await db.commit()
    await _audit("delete", "user", str(user_id), str(admin_user.id))


@router.put("/users/{user_id}/suspend", response_model=UserOut)
async def suspend_user(user_id: uuid.UUID, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if user.id == admin_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot suspend yourself")
    user.is_active = False
    await db.commit()
    await db.refresh(user)
    await _audit("suspend", "user", str(user.id), str(admin_user.id))
    return UserOut.model_validate(user)


@router.put("/users/{user_id}/unsuspend", response_model=UserOut)
async def unsuspend_user(user_id: uuid.UUID, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.is_active = True
    await db.commit()
    await db.refresh(user)
    await _audit("unsuspend", "user", str(user.id), str(admin_user.id))
    return UserOut.model_validate(user)


# ── Zone Management (extended) ───────────────────────────────────────────


@router.put("/zones/{zone_id}/activate", response_model=ZoneOut)
async def activate_zone(zone_id: uuid.UUID, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Zone).where(Zone.id == zone_id))
    zone = result.scalar_one_or_none()
    if not zone:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Zone not found")
    zone.is_active = True
    await db.commit()
    await db.refresh(zone)
    await _audit("activate", "zone", str(zone.id), str(admin_user.id))
    return ZoneOut.model_validate(zone)


@router.put("/zones/{zone_id}/deactivate", response_model=ZoneOut)
async def deactivate_zone(zone_id: uuid.UUID, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Zone).where(Zone.id == zone_id))
    zone = result.scalar_one_or_none()
    if not zone:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Zone not found")
    zone.is_active = False
    await db.commit()
    await db.refresh(zone)
    await _audit("deactivate", "zone", str(zone.id), str(admin_user.id))
    return ZoneOut.model_validate(zone)


# ── Request Monitoring ───────────────────────────────────────────────────


@router.get("/requests/stats")
async def request_stats(admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    from app.models.service_request import ServiceRequest, RequestStatus
    total_q = await db.execute(select(func.count(ServiceRequest.id)))
    total = total_q.scalar() or 0
    pending_q = await db.execute(select(func.count(ServiceRequest.id)).where(ServiceRequest.status == RequestStatus.pending))
    pending = pending_q.scalar() or 0
    active_q = await db.execute(select(func.count(ServiceRequest.id)).where(ServiceRequest.status.in_([RequestStatus.accepted, RequestStatus.in_progress])))
    active = active_q.scalar() or 0
    completed_q = await db.execute(select(func.count(ServiceRequest.id)).where(ServiceRequest.status == RequestStatus.completed))
    completed = completed_q.scalar() or 0
    return {"total": total, "pending": pending, "active": active, "completed": completed}


# ── Original Endpoints ───────────────────────────────────────────────────


def _zone_to_out(zone_row, boundary_geojson: str | None) -> ZoneOut:
    data = {
        "id": zone_row.id,
        "name": zone_row.name,
        "city": zone_row.city,
        "is_active": zone_row.is_active,
        "center_lat": zone_row.center_lat,
        "center_lng": zone_row.center_lng,
        "boundary": json.loads(boundary_geojson) if boundary_geojson else None,
        "created_at": zone_row.created_at,
    }
    return ZoneOut(**data)


@router.get("/zones", response_model=list[ZoneOut])
async def list_zones(admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    cached = await cache_get("zones:list")
    if cached:
        return [ZoneOut(**z) for z in cached]
    result = await db.execute(
        select(Zone, ST_AsGeoJSON(Zone.boundary).label("boundary_json")).order_by(Zone.name)
    )
    zones = [_zone_to_out(row.Zone, row.boundary_json) for row in result]
    await cache_set("zones:list", [z.model_dump(mode="json") for z in zones], ttl_seconds=60)
    return zones


@router.post("/zones", response_model=ZoneOut, status_code=status.HTTP_201_CREATED)
async def create_zone(body: ZoneCreate, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    zone = Zone(
        name=body.name,
        city=body.city,
        center_lat=body.center_lat,
        center_lng=body.center_lng,
    )
    db.add(zone)
    await db.flush()
    if body.boundary:
        await db.execute(
            sa_text(
                "UPDATE zones SET boundary = ST_GeomFromGeoJSON(:geojson) WHERE id = :id"
            ).bindparams(geojson=json.dumps(body.boundary), id=zone.id)
        )
    await db.commit()
    await db.refresh(zone)
    await _audit("create", "zone", str(zone.id), str(admin_user.id), f"name={body.name}, city={body.city}")
    result = await db.execute(
        select(Zone, ST_AsGeoJSON(Zone.boundary).label("boundary_json")).where(Zone.id == zone.id)
    )
    row = result.one()
    return _zone_to_out(row.Zone, row.boundary_json)


@router.put("/zones/{zone_id}", response_model=ZoneOut)
async def update_zone(zone_id: uuid.UUID, body: ZoneUpdate, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Zone).where(Zone.id == zone_id))
    zone = result.scalar_one_or_none()
    if not zone:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Zone not found")
    if body.name is not None:
        zone.name = body.name
    if body.city is not None:
        zone.city = body.city
    if body.is_active is not None:
        zone.is_active = body.is_active
    if body.center_lat is not None:
        zone.center_lat = body.center_lat
    if body.center_lng is not None:
        zone.center_lng = body.center_lng
    if body.boundary is not None:
        await db.execute(
            sa_text(
                "UPDATE zones SET boundary = ST_GeomFromGeoJSON(:geojson) WHERE id = :id"
            ).bindparams(geojson=json.dumps(body.boundary), id=zone.id)
        )
    await db.commit()
    await db.refresh(zone)
    await _audit("update", "zone", str(zone.id), str(admin_user.id))
    result = await db.execute(
        select(Zone, ST_AsGeoJSON(Zone.boundary).label("boundary_json")).where(Zone.id == zone.id)
    )
    row = result.one()
    return _zone_to_out(row.Zone, row.boundary_json)


@router.delete("/zones/{zone_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_zone(zone_id: uuid.UUID, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Zone).where(Zone.id == zone_id))
    zone = result.scalar_one_or_none()
    if not zone:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Zone not found")
    await db.delete(zone)
    await db.commit()
    await _audit("delete", "zone", str(zone_id), str(admin_user.id))


@router.get("/zones/{zone_id}/preview")
async def preview_zone(zone_id: uuid.UUID, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Zone, ST_AsGeoJSON(Zone.boundary).label("boundary_json")).where(Zone.id == zone_id)
    )
    row = result.one_or_none()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Zone not found")
    return _zone_to_out(row.Zone, row.boundary_json).model_dump(mode="json")


@router.get("/schedules", response_model=list[PickupScheduleOut])
async def list_schedules(admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    cached = await cache_get("schedules:list")
    if cached:
        return [PickupScheduleOut(**s) for s in cached]
    result = await db.execute(select(PickupSchedule).order_by(PickupSchedule.day_of_week))
    schedules = [PickupScheduleOut.model_validate(row) for row in result.scalars()]
    await cache_set("schedules:list", [s.model_dump(mode="json") for s in schedules], ttl_seconds=60)
    return schedules


@router.post("/schedules", response_model=PickupScheduleOut, status_code=status.HTTP_201_CREATED)
async def create_schedule(body: PickupScheduleCreate, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    zone_result = await db.execute(select(Zone).where(Zone.id == uuid.UUID(body.zone_id)))
    if not zone_result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Zone not found")
    schedule = PickupSchedule(
        zone_id=uuid.UUID(body.zone_id),
        waste_type=body.waste_type,
        day_of_week=body.day_of_week,
        time_window_start=body.time_window_start,
        time_window_end=body.time_window_end,
    )
    db.add(schedule)
    await db.commit()
    await db.refresh(schedule)
    await _audit("create", "schedule", str(schedule.id), str(admin_user.id), f"zone={body.zone_id}")
    return PickupScheduleOut.model_validate(schedule)


@router.put("/schedules/{schedule_id}", response_model=PickupScheduleOut)
async def update_schedule(schedule_id: uuid.UUID, body: PickupScheduleUpdate, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(PickupSchedule).where(PickupSchedule.id == schedule_id))
    schedule = result.scalar_one_or_none()
    if not schedule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Schedule not found")
    if body.waste_type is not None:
        schedule.waste_type = body.waste_type
    if body.day_of_week is not None:
        schedule.day_of_week = body.day_of_week
    if body.time_window_start is not None:
        schedule.time_window_start = body.time_window_start
    if body.time_window_end is not None:
        schedule.time_window_end = body.time_window_end
    await db.commit()
    await db.refresh(schedule)
    await _audit("update", "schedule", str(schedule.id), str(admin_user.id))
    return PickupScheduleOut.model_validate(schedule)


@router.delete("/schedules/{schedule_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_schedule(schedule_id: uuid.UUID, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(PickupSchedule).where(PickupSchedule.id == schedule_id))
    schedule = result.scalar_one_or_none()
    if not schedule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Schedule not found")
    await db.delete(schedule)
    await db.commit()
    await _audit("delete", "schedule", str(schedule_id), str(admin_user.id))


@router.get("/collectors", response_model=list[UserOut])
async def list_collectors(admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.role == UserRole.collector).order_by(User.email))
    return [UserOut.model_validate(row) for row in result.scalars()]


@router.put("/collectors/{user_id}/zone")
async def assign_collector_zone(user_id: uuid.UUID, zone_id: uuid.UUID, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.id == user_id, User.role == UserRole.collector))
    collector = result.scalar_one_or_none()
    if not collector:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collector not found")
    zone_result = await db.execute(select(Zone).where(Zone.id == zone_id))
    if not zone_result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Zone not found")
    collector.zone_id = zone_id
    await db.commit()
    await _audit("assign", "collector_zone", str(user_id), str(admin_user.id), f"zone={zone_id}")
    return {"message": "Collector zone updated"}


@router.get("/completion-rates", response_model=list[CompletionRateOut])
async def completion_rates(start_date: date | None = None, end_date: date | None = None, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    if not start_date:
        start_date = date.today() - timedelta(days=30)
    if not end_date:
        end_date = date.today()
    cached = await cache_get(f"rates:{start_date.isoformat()}:{end_date.isoformat()}")
    if cached:
        return [CompletionRateOut(**r) for r in cached]
    zones_result = await db.execute(select(Zone))
    zones = zones_result.scalars().all()
    rates = []
    for zone in zones:
        result = await db.execute(
            select(
                func.count(PickupLog.id),
                func.sum(sql_case((PickupLog.status == PickupStatus.completed, 1), else_=0)),
                func.sum(sql_case((PickupLog.status == PickupStatus.missed, 1), else_=0)),
            ).where(
                PickupLog.zone_id == zone.id,
                PickupLog.date >= start_date,
                PickupLog.date <= end_date,
            )
        )
        total, completed, missed = result.one()
        total = total or 0
        completed = completed or 0
        missed = missed or 0
        rates.append(CompletionRateOut(
            zone_id=str(zone.id),
            zone_name=zone.name,
            total=total,
            completed=completed,
            missed=missed,
            rate=round((completed / total * 100) if total > 0 else 0.0, 2),
        ))
    await cache_set(f"rates:{start_date.isoformat()}:{end_date.isoformat()}", [r.model_dump() for r in rates], ttl_seconds=120)
    return rates
