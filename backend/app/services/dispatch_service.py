from __future__ import annotations

import math
import uuid
from datetime import datetime, timedelta
from typing import Sequence

from sqlalchemy import exists, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.dispatch import (
    BatchRequestStatus,
    BatchStatus,
    PickupBatch,
    PickupBatchRequest,
)
from app.models.service_request import RequestStatus, ServiceRequest


MAX_BATCH_SIZE = 5
MAX_PAIRWISE_DISTANCE_KM = 2.0
PICKUP_LEAD_MINUTES = 20
MAX_PICKUP_WINDOW_MINUTES = 30


def haversine_km(
    latitude_a: float,
    longitude_a: float,
    latitude_b: float,
    longitude_b: float,
) -> float:
    """Return the great-circle distance between two coordinates in kilometres."""
    earth_radius_km = 6371.0
    lat_a, lat_b = math.radians(latitude_a), math.radians(latitude_b)
    delta_lat = math.radians(latitude_b - latitude_a)
    delta_lng = math.radians(longitude_b - longitude_a)

    value = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat_a) * math.cos(lat_b) * math.sin(delta_lng / 2) ** 2
    )
    return 2 * earth_radius_km * math.asin(math.sqrt(min(1.0, value)))


def build_request_clusters(
    requests: Sequence[ServiceRequest],
    *,
    max_batch_size: int = MAX_BATCH_SIZE,
    max_distance_km: float = MAX_PAIRWISE_DISTANCE_KM,
) -> list[list[ServiceRequest]]:
    """
    Greedily group requests so every pair in a group is within the distance cap.

    Single requests are deliberately left unbatched until a nearby request arrives.
    Input order is made deterministic by creation time and UUID.
    """
    if max_batch_size < 2:
        raise ValueError("max_batch_size must be at least 2")
    if max_batch_size > MAX_BATCH_SIZE:
        raise ValueError(f"max_batch_size cannot exceed {MAX_BATCH_SIZE}")
    if not 0 < max_distance_km <= MAX_PAIRWISE_DISTANCE_KM:
        raise ValueError(f"max_distance_km must be greater than 0 and at most {MAX_PAIRWISE_DISTANCE_KM}")

    remaining = sorted(requests, key=lambda item: (item.created_at, str(item.id)))
    clusters: list[list[ServiceRequest]] = []

    while remaining:
        seed = remaining.pop(0)
        cluster = [seed]
        deferred: list[ServiceRequest] = []

        for candidate in remaining:
            within_distance = all(
                haversine_km(
                    member.latitude,
                    member.longitude,
                    candidate.latitude,
                    candidate.longitude,
                ) <= max_distance_km
                for member in cluster
            )
            if within_distance and len(cluster) < max_batch_size:
                cluster.append(candidate)
            else:
                deferred.append(candidate)

        remaining = deferred
        if len(cluster) >= 2:
            clusters.append(cluster)

    return clusters


async def generate_pickup_batches(
    db: AsyncSession,
    *,
    now: datetime | None = None,
    max_candidates_per_zone: int = 500,
) -> list[uuid.UUID]:
    """
    Create batches from pending, unexpired requests, grouped independently by zone.

    Row-level SKIP LOCKED prevents concurrent dispatch workers from selecting the
    same requests. The active-membership unique index is the final duplicate guard.
    The caller owns the transaction and must commit or roll it back.
    """
    dispatch_time = now or datetime.utcnow()
    pickup_at = dispatch_time + timedelta(minutes=PICKUP_LEAD_MINUTES)
    if pickup_at > dispatch_time + timedelta(minutes=MAX_PICKUP_WINDOW_MINUTES):
        raise ValueError("pickup_at must be within 30 minutes of batch creation")

    active_membership = exists(
        select(PickupBatchRequest.request_id).where(
            PickupBatchRequest.request_id == ServiceRequest.id,
            PickupBatchRequest.removed_at.is_(None),
        )
    )

    zone_result = await db.execute(
        select(ServiceRequest.zone_id)
        .where(
            ServiceRequest.status == RequestStatus.pending,
            ServiceRequest.expires_at > dispatch_time,
            ~active_membership,
        )
        .distinct()
    )
    zone_ids = list(zone_result.scalars().all())
    created_batch_ids: list[uuid.UUID] = []

    for zone_id in zone_ids:
        request_result = await db.execute(
            select(ServiceRequest)
            .where(
                ServiceRequest.zone_id == zone_id,
                ServiceRequest.status == RequestStatus.pending,
                ServiceRequest.expires_at > dispatch_time,
                ~active_membership,
            )
            .order_by(ServiceRequest.created_at, ServiceRequest.id)
            .limit(max_candidates_per_zone)
            .with_for_update(skip_locked=True)
        )
        eligible_requests = list(request_result.scalars().all())

        for cluster in build_request_clusters(eligible_requests):
            try:
                async with db.begin_nested():
                    batch = PickupBatch(
                        zone_id=zone_id,
                        status=BatchStatus.generated,
                        pickup_at=pickup_at,
                        max_requests=MAX_BATCH_SIZE,
                        max_distance_km=MAX_PAIRWISE_DISTANCE_KM,
                        created_at=dispatch_time,
                    )
                    db.add(batch)
                    await db.flush()

                    for request in cluster:
                        db.add(
                            PickupBatchRequest(
                                batch_id=batch.id,
                                request_id=request.id,
                                status=BatchRequestStatus.assigned,
                                created_at=dispatch_time,
                            )
                        )
                        # Once grouped, the request remains available until the
                        # scheduled pickup window; offer expiry is tracked separately.
                        request.expires_at = pickup_at

                    await db.flush()
                    created_batch_ids.append(batch.id)
            except IntegrityError:
                # Another worker may have claimed one of these requests first.
                # The partial unique index rolls back this batch's savepoint.
                continue

    return created_batch_ids
