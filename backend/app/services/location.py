import json
import uuid
import math
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession


async def resolve_zone(db: AsyncSession, lat: float, lng: float) -> uuid.UUID | None:
    result = await db.execute(
        sa_text(
            "SELECT id FROM zones "
            "WHERE is_active = TRUE AND boundary IS NOT NULL "
            "AND ST_Contains(boundary, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)) "
            "ORDER BY ST_Area(boundary::geography) ASC "
            "LIMIT 1"
        ).bindparams(lat=lat, lng=lng)
    )
    row = result.one_or_none()
    return row[0] if row else None


async def zone_contains(db: AsyncSession, zone_id: uuid.UUID, lat: float, lng: float) -> bool:
    result = await db.execute(
        sa_text(
            "SELECT ST_Contains(boundary, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)) "
            "FROM zones WHERE id = :zone_id"
        ).bindparams(lat=lat, lng=lng, zone_id=zone_id)
    )
    row = result.one_or_none()
    return bool(row[0]) if row else False


def circle_to_polygon_geojson(lat: float, lng: float, radius_km: float, num_points: int = 32) -> dict:
    coords = []
    for i in range(num_points + 1):
        angle = 2 * math.pi * i / num_points
        dx = radius_km / 111.32 * math.cos(angle)
        dy = radius_km / (111.32 * math.cos(math.radians(lat))) * math.sin(angle)
        coords.append([lng + dy, lat + dx])
    return {"type": "Polygon", "coordinates": [coords]}
