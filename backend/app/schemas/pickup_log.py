import uuid
from datetime import date, datetime
from pydantic import BaseModel


class PickupLogOut(BaseModel):
    id: uuid.UUID
    zone_id: uuid.UUID
    date: date
    waste_type: str
    time_window_start: str
    time_window_end: str
    status: str
    completed_by: uuid.UUID | None = None
    completed_at: datetime | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class PickupLogComplete(BaseModel):
    pickup_log_id: str


class CompletionRateOut(BaseModel):
    zone_id: str
    zone_name: str
    total: int
    completed: int
    missed: int
    rate: float
