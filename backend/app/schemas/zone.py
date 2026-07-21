import uuid
from datetime import datetime
from pydantic import BaseModel


class ZoneCreate(BaseModel):
    name: str
    city: str
    center_lat: float | None = None
    center_lng: float | None = None
    boundary: dict | None = None


class ZoneUpdate(BaseModel):
    name: str | None = None
    city: str | None = None
    is_active: bool | None = None
    center_lat: float | None = None
    center_lng: float | None = None
    boundary: dict | None = None


class ZoneOut(BaseModel):
    id: uuid.UUID
    name: str
    city: str
    is_active: bool = True
    center_lat: float | None = None
    center_lng: float | None = None
    boundary: dict | None = None
    created_at: datetime

    model_config = {"from_attributes": True}
