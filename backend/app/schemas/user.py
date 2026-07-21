import uuid
from datetime import datetime
from pydantic import BaseModel, EmailStr


class UserRegister(BaseModel):
    username: str
    email: EmailStr
    password: str
    role: str = "citizen"
    phone: str | None = None
    zone_id: str | None = None
    latitude: float | None = None
    longitude: float | None = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    username: str | None = None
    email: str | None = None
    role: str | None = None
    phone: str | None = None
    zone_id: str | None = None
    is_active: bool | None = None
    latitude: float | None = None
    longitude: float | None = None
    photo_url: str | None = None


class UserOut(BaseModel):
    id: uuid.UUID
    username: str
    email: str
    role: str
    phone: str | None = None
    zone_id: uuid.UUID | None = None
    is_active: bool = True
    latitude: float | None = None
    longitude: float | None = None
    photo_url: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
