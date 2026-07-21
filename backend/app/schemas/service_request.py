import uuid
from datetime import datetime
from pydantic import BaseModel


class ServiceRequestCreate(BaseModel):
    latitude: float
    longitude: float
    address: str
    waste_type: str
    notes: str | None = None


class ServiceRequestOut(BaseModel):
    id: uuid.UUID
    customer_id: uuid.UUID
    accepted_by: uuid.UUID | None = None
    zone_id: uuid.UUID
    status: str
    latitude: float
    longitude: float
    address: str
    waste_type: str
    notes: str | None = None
    sla_minutes: int
    accepted_at: datetime | None = None
    completed_at: datetime | None = None
    expires_at: datetime
    created_at: datetime

    model_config = {"from_attributes": True}


class ServiceRequestBrowseOut(BaseModel):
    id: uuid.UUID
    zone_id: uuid.UUID
    status: str
    latitude: float
    longitude: float
    address: str
    waste_type: str
    notes: str | None = None
    distance_km: float | None = None
    expires_at: datetime
    created_at: datetime

    model_config = {"from_attributes": True}


class ServiceRequestAcceptOut(BaseModel):
    id: uuid.UUID
    customer_id: uuid.UUID
    status: str
    accepted_at: datetime | None = None
    customer_name: str | None = None
    customer_phone: str | None = None
    customer_photo_url: str | None = None
    latitude: float
    longitude: float
    address: str
    waste_type: str
    notes: str | None = None
    sla_minutes: int
    expires_at: datetime

    model_config = {"from_attributes": True}


class PickerInfoOut(BaseModel):
    id: uuid.UUID
    name: str
    phone: str | None = None
    photo_url: str | None = None
