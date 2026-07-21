import uuid
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.auth.dependencies import get_current_user, get_admin_user
from app.models.user import User
from app.models.subscription import SubscriptionPlan, UserSubscription
from app.schemas.subscription import (
    SubscriptionPlanCreate, SubscriptionPlanOut,
    UserSubscriptionOut, SubscribeCreate,
)
from app.clients import insert_one, COLLECTION_AUDIT_LOG

router = APIRouter(prefix="/subscriptions", tags=["subscriptions"])


# ── Admin: Plan CRUD ─────────────────────────────────────────────────────


@router.get("/plans", response_model=list[SubscriptionPlanOut])
async def list_plans(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(SubscriptionPlan).where(SubscriptionPlan.is_active == True).order_by(SubscriptionPlan.price))
    return [SubscriptionPlanOut.model_validate(row) for row in result.scalars()]


@router.get("/plans/all", response_model=list[SubscriptionPlanOut])
async def list_all_plans(admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(SubscriptionPlan).order_by(SubscriptionPlan.price))
    return [SubscriptionPlanOut.model_validate(row) for row in result.scalars()]


@router.post("/plans", response_model=SubscriptionPlanOut, status_code=status.HTTP_201_CREATED)
async def create_plan(body: SubscriptionPlanCreate, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    plan = SubscriptionPlan(
        name=body.name,
        description=body.description,
        price=body.price,
        duration_days=body.duration_days,
        requests_per_month=body.requests_per_month,
    )
    db.add(plan)
    await db.commit()
    await db.refresh(plan)
    return SubscriptionPlanOut.model_validate(plan)


@router.put("/plans/{plan_id}", response_model=SubscriptionPlanOut)
async def update_plan(plan_id: uuid.UUID, body: SubscriptionPlanCreate, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(SubscriptionPlan).where(SubscriptionPlan.id == plan_id))
    plan = result.scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plan not found")
    plan.name = body.name
    plan.description = body.description
    plan.price = body.price
    plan.duration_days = body.duration_days
    plan.requests_per_month = body.requests_per_month
    await db.commit()
    await db.refresh(plan)
    return SubscriptionPlanOut.model_validate(plan)


@router.delete("/plans/{plan_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_plan(plan_id: uuid.UUID, admin_user: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(SubscriptionPlan).where(SubscriptionPlan.id == plan_id))
    plan = result.scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plan not found")
    plan.is_active = False
    await db.commit()


# ── User: Subscribe to a plan ────────────────────────────────────────────


@router.post("/subscribe", response_model=UserSubscriptionOut)
async def subscribe(body: SubscribeCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    plan_result = await db.execute(select(SubscriptionPlan).where(SubscriptionPlan.id == uuid.UUID(body.plan_id), SubscriptionPlan.is_active == True))
    plan = plan_result.scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plan not found")

    existing = await db.execute(
        select(UserSubscription).where(
            UserSubscription.user_id == current_user.id,
            UserSubscription.is_active == True,
        )
    )
    old_sub = existing.scalar_one_or_none()
    if old_sub:
        old_sub.is_active = False

    now = datetime.utcnow()
    sub = UserSubscription(
        user_id=current_user.id,
        plan_id=plan.id,
        start_date=now,
        end_date=now + timedelta(days=plan.duration_days),
    )
    db.add(sub)
    await db.commit()
    await db.refresh(sub)
    return UserSubscriptionOut.model_validate(sub)


# ── User: Get my subscription ────────────────────────────────────────────


@router.get("/my", response_model=UserSubscriptionOut | None)
async def my_subscription(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(UserSubscription).where(
            UserSubscription.user_id == current_user.id,
            UserSubscription.is_active == True,
        )
    )
    sub = result.scalar_one_or_none()
    if not sub:
        return None
    plan_result = await db.execute(select(SubscriptionPlan).where(SubscriptionPlan.id == sub.plan_id))
    plan = plan_result.scalar_one_or_none()
    if plan:
        sub.plan = plan
    return UserSubscriptionOut.model_validate(sub)
