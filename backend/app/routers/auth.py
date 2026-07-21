import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Response, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.auth.jwt import hash_password, verify_password, create_access_token, decode_access_token
from app.auth.dependencies import get_current_user
from app.models.user import User, UserRole
from app.schemas.user import UserRegister, UserLogin, UserOut
from app.services.location import resolve_zone
from app.clients import blacklist_token, set_user_session, delete_user_session

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(body: UserRegister, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == body.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
    result = await db.execute(select(User).where(User.username == body.username))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already exists")
    try:
        role = UserRole(body.role)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role")

    zone_id = None
    if body.latitude is not None and body.longitude is not None:
        resolved = await resolve_zone(db, body.latitude, body.longitude)
        if resolved:
            zone_id = resolved
    elif body.zone_id:
        zone_id = uuid.UUID(body.zone_id)

    user = User(
        username=body.username,
        email=body.email,
        hashed_password=hash_password(body.password),
        role=role,
        phone=body.phone,
        zone_id=zone_id,
        latitude=body.latitude,
        longitude=body.longitude,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return {"message": "User registered", "user": UserOut.model_validate(user)}


@router.post("/login")
async def login(body: UserLogin, response: Response, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == body.email))
    user = result.scalar_one_or_none()
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    token, jti, ttl = create_access_token({"sub": str(user.id), "role": user.role.value})
    await set_user_session(str(user.id), {"role": user.role.value, "email": user.email}, ttl)
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        max_age=ttl,
        samesite="lax",
        secure=False,
    )
    return {"access_token": token, "token_type": "bearer", "user": UserOut.model_validate(user)}


@router.post("/logout")
async def logout(
    response: Response,
    request: Request,
    current_user: User = Depends(get_current_user),
):
    auth_header = request.headers.get("authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.removeprefix("Bearer ")
        payload = decode_access_token(token)
        if payload and "jti" in payload:
            exp = payload.get("exp", 0)
            now = int(datetime.utcnow().timestamp())
            await blacklist_token(payload["jti"], max(exp - now, 3600))
    await delete_user_session(str(current_user.id))
    response.delete_cookie("access_token")
    return {"message": "Logged out"}


@router.get("/me", response_model=UserOut)
async def me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.get("/sessions")
async def list_sessions(current_user: User = Depends(get_current_user)):
    from app.clients import get_user_session
    session = await get_user_session(str(current_user.id))
    return {"active_session": bool(session), "data": session}
