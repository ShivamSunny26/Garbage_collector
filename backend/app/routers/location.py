from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.services.location import resolve_zone

router = APIRouter(prefix="/users", tags=["location"])


class LocationInput(BaseModel):
    latitude: float
    longitude: float


@router.post("/location")
async def submit_location(body: LocationInput, db: AsyncSession = Depends(get_db)):
    zone_id = await resolve_zone(db, body.latitude, body.longitude)
    if zone_id:
        return {
            "zone_id": str(zone_id),
            "serviceable": True,
            "message": "Location is within a serviceable zone",
        }
    return {
        "zone_id": None,
        "serviceable": False,
        "message": "Location is not within any serviceable zone",
    }
