import uuid
import math
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, update, exists

from app.database import get_db
from app.auth.dependencies import get_current_user, get_citizen_user, get_collector_user
from app.models.user import User, UserRole
from app.models.zone import Zone
from app.models.service_request import ServiceRequest, RequestStatus
from app.models.dispatch import PickupBatchRequest
from app.services.dispatch_service import generate_pickup_batches
from app.services.location import resolve_zone
from app.schemas.service_request import (
    ServiceRequestCreate, ServiceRequestOut, ServiceRequestBrowseOut,
    ServiceRequestAcceptOut, PickerInfoOut,
)
router = APIRouter(prefix="/requests", tags=["requests"])


def _haversine_km(lat1, lon1, lat2, lon2):
    R = 6371
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


# ── Citizen: Raise a request ─────────────────────────────────────────────


@router.post("/raise", response_model=ServiceRequestOut, status_code=status.HTTP_201_CREATED)
async def raise_request(
    body: ServiceRequestCreate,
    current_user: User = Depends(get_citizen_user),
    db: AsyncSession = Depends(get_db),
):
    if not current_user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Your account is suspended")

    zone_id = await resolve_zone(db, body.latitude, body.longitude)
    if not zone_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Location is outside all serviceable zones")

    zone_result = await db.execute(select(Zone).where(Zone.id == zone_id, Zone.is_active == True))
    zone = zone_result.scalar_one_or_none()
    if not zone:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Zone not found or inactive")

    existing = await db.execute(
        select(ServiceRequest).where(
            ServiceRequest.customer_id == current_user.id,
            ServiceRequest.status.in_([RequestStatus.pending, RequestStatus.accepted, RequestStatus.in_progress]),
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You already have an active request")

    sla_minutes = 60
    request = ServiceRequest(
        customer_id=current_user.id,
        zone_id=zone_id,
        latitude=body.latitude,
        longitude=body.longitude,
        address=body.address,
        waste_type=body.waste_type,
        notes=body.notes,
        sla_minutes=sla_minutes,
        expires_at=datetime.utcnow() + timedelta(minutes=5),
    )
    db.add(request)
    await db.commit()
    await db.refresh(request)

    # Every new request can complete a nearby cluster and trigger batch generation.
    await generate_pickup_batches(db)
    await db.refresh(request)

    return ServiceRequestOut.model_validate(request)


# ── Citizen: Get my requests ─────────────────────────────────────────────


@router.get("/my", response_model=list[ServiceRequestOut])
async def my_requests(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(ServiceRequest).where(ServiceRequest.customer_id == current_user.id).order_by(ServiceRequest.created_at.desc())
    )
    return [ServiceRequestOut.model_validate(row) for row in result.scalars()]


# ── Citizen: Get picker info for accepted request ────────────────────────


@router.get("/my/{request_id}/picker", response_model=PickerInfoOut)
async def get_request_picker(
    request_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(ServiceRequest).where(ServiceRequest.id == request_id, ServiceRequest.customer_id == current_user.id)
    )
    req = result.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found")
    if not req.accepted_by:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No picker assigned yet")

    picker_result = await db.execute(select(User).where(User.id == req.accepted_by))
    picker = picker_result.scalar_one_or_none()
    if not picker:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Picker not found")

    return PickerInfoOut(
        id=picker.id,
        name=picker.username,
        phone=picker.phone,
        photo_url=picker.photo_url,
    )


# ── Collector: Browse nearby pending requests ────────────────────────────


@router.get("/browse", response_model=list[ServiceRequestBrowseOut])
async def browse_requests(
    lat: float | None = None,
    lng: float | None = None,
    zone_id: str | None = None,
    current_user: User = Depends(get_collector_user),
    db: AsyncSession = Depends(get_db),
):
    if not current_user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Your account is suspended")

    if not current_user.zone_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Your collector account is not assigned to a service zone")

    if zone_id:
        try:
            requested_zone_id = uuid.UUID(zone_id)
        except ValueError:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid zone_id")
        if requested_zone_id != current_user.zone_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You cannot browse requests outside your assigned zone")

    query = select(ServiceRequest).where(
        ServiceRequest.status == RequestStatus.pending,
        ServiceRequest.zone_id == current_user.zone_id,
        ServiceRequest.expires_at > datetime.utcnow(),
        ~exists(
            select(PickupBatchRequest.request_id).where(
                PickupBatchRequest.request_id == ServiceRequest.id,
                PickupBatchRequest.removed_at.is_(None),
            )
        ),
    )

    result = await db.execute(query.order_by(ServiceRequest.created_at.desc()))
    requests = result.scalars().all()

    picker_lat = lat if lat is not None else current_user.latitude
    picker_lng = lng if lng is not None else current_user.longitude

    output = []
    for req in requests:
        dist = None
        if picker_lat is not None and picker_lng is not None:
            dist = round(_haversine_km(picker_lat, picker_lng, req.latitude, req.longitude), 2)
        output.append(ServiceRequestBrowseOut(
            id=req.id,
            zone_id=req.zone_id,
            status=req.status.value,
            latitude=req.latitude,
            longitude=req.longitude,
            address=req.address,
            waste_type=req.waste_type,
            notes=req.notes,
            distance_km=dist,
            expires_at=req.expires_at,
            created_at=req.created_at,
        ))

    return output


# ── Collector: Accept a request ──────────────────────────────────────────


@router.post("/{request_id}/accept", response_model=ServiceRequestAcceptOut)
async def accept_request(
    request_id: uuid.UUID,
    current_user: User = Depends(get_collector_user),
    db: AsyncSession = Depends(get_db),
):
    if not current_user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Your account is suspended")

    if not current_user.zone_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Your collector account is not assigned to a service zone")

    lookup = await db.execute(select(ServiceRequest).where(ServiceRequest.id == request_id))
    req = lookup.scalar_one_or_none()
    if not req or req.zone_id != current_user.zone_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found in your assigned zone")
    if req.status != RequestStatus.pending:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Request is no longer pending")

    active_batch = await db.execute(
        select(PickupBatchRequest.batch_id).where(
            PickupBatchRequest.request_id == req.id,
            PickupBatchRequest.removed_at.is_(None),
        )
    )
    if active_batch.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This request is part of a pickup batch and must be accepted through its batch offer",
        )

    now = datetime.utcnow()
    if req.expires_at <= now:
        await db.execute(
            update(ServiceRequest)
            .where(ServiceRequest.id == request_id, ServiceRequest.status == RequestStatus.pending)
            .values(status=RequestStatus.expired)
        )
        await db.commit()
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="Request has expired")

    # Conditional UPDATE makes acceptance atomic: concurrent collectors cannot claim the same request.
    accepted = await db.execute(
        update(ServiceRequest)
        .where(
            ServiceRequest.id == request_id,
            ServiceRequest.zone_id == current_user.zone_id,
            ServiceRequest.status == RequestStatus.pending,
            ServiceRequest.expires_at > now,
        )
        .values(
            status=RequestStatus.accepted,
            accepted_by=current_user.id,
            accepted_at=now,
        )
        .returning(ServiceRequest)
    )
    req = accepted.scalar_one_or_none()
    if not req:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Request was already taken or is no longer available")

    await db.commit()
    await db.refresh(req)

    customer_result = await db.execute(select(User).where(User.id == req.customer_id))
    customer = customer_result.scalar_one_or_none()

    return ServiceRequestAcceptOut(
        id=req.id,
        customer_id=req.customer_id,
        status=req.status.value,
        accepted_at=req.accepted_at,
        customer_name=customer.username if customer else None,
        customer_phone=customer.phone if customer else None,
        customer_photo_url=customer.photo_url if customer else None,
        latitude=req.latitude,
        longitude=req.longitude,
        address=req.address,
        waste_type=req.waste_type,
        notes=req.notes,
        sla_minutes=req.sla_minutes,
        expires_at=req.expires_at,
    )


# ── Collector: Mark request as in_progress ───────────────────────────────


@router.put("/{request_id}/start")
async def start_request(request_id: uuid.UUID, current_user: User = Depends(get_collector_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(ServiceRequest).where(
            ServiceRequest.id == request_id,
            ServiceRequest.accepted_by == current_user.id,
            ServiceRequest.status == RequestStatus.accepted,
        )
    )
    req = result.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found or not in accepted state")
    req.status = RequestStatus.in_progress
    await db.commit()
    return {"message": "Request started"}


# ── Collector: Mark request as completed ─────────────────────────────────


@router.put("/{request_id}/complete")
async def complete_request(request_id: uuid.UUID, current_user: User = Depends(get_collector_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(ServiceRequest).where(
            ServiceRequest.id == request_id,
            ServiceRequest.accepted_by == current_user.id,
            or_(ServiceRequest.status == RequestStatus.accepted, ServiceRequest.status == RequestStatus.in_progress),
        )
    )
    req = result.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found or not in active state")
    req.status = RequestStatus.completed
    req.completed_at = datetime.utcnow()
    await db.commit()
    return {"message": "Request completed"}


# ── Collector: My accepted requests ──────────────────────────────────────


@router.get("/my-accepted", response_model=list[ServiceRequestOut])
async def my_accepted_requests(current_user: User = Depends(get_collector_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(ServiceRequest).where(ServiceRequest.accepted_by == current_user.id).order_by(ServiceRequest.created_at.desc())
    )
    return [ServiceRequestOut.model_validate(row) for row in result.scalars()]
