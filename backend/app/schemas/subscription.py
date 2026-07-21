import uuid
from datetime import datetime
from pydantic import BaseModel


class SubscriptionPlanCreate(BaseModel):
    name: str
    description: str | None = None
    price: float
    duration_days: int
    requests_per_month: int | None = None


class SubscriptionPlanOut(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None = None
    price: float
    duration_days: int
    requests_per_month: int | None = None
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UserSubscriptionOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    plan_id: uuid.UUID
    start_date: datetime
    end_date: datetime
    is_active: bool
    plan: SubscriptionPlanOut | None = None

    model_config = {"from_attributes": True}


class SubscribeCreate(BaseModel):
    plan_id: str
