import uuid
from datetime import datetime
from pydantic import BaseModel, field_validator


class PickupScheduleCreate(BaseModel):
    zone_id: str
    waste_type: str
    day_of_week: int
    time_window_start: str
    time_window_end: str

    @field_validator("day_of_week")
    @classmethod
    def validate_day(cls, v):
        if v < 0 or v > 6:
            raise ValueError("day_of_week must be 0 (Mon) through 6 (Sun)")
        return v

    @field_validator("time_window_start", "time_window_end")
    @classmethod
    def validate_time(cls, v):
        parts = v.split(":")
        if len(parts) != 2:
            raise ValueError("Time must be in HH:MM format")
        h, m = parts
        if not (0 <= int(h) <= 23 and 0 <= int(m) <= 59):
            raise ValueError("Invalid time value")
        return v


class PickupScheduleUpdate(BaseModel):
    waste_type: str | None = None
    day_of_week: int | None = None
    time_window_start: str | None = None
    time_window_end: str | None = None


class PickupScheduleOut(BaseModel):
    id: uuid.UUID
    zone_id: uuid.UUID
    waste_type: str
    day_of_week: int
    time_window_start: str
    time_window_end: str
    created_at: datetime

    model_config = {"from_attributes": True}
