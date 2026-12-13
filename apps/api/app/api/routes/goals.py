"""
Goals API routes - CRUD for learning goals.
"""
import uuid
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
from app.db.models import Goal, User
from app.db.session import get_session

router = APIRouter(prefix="/goals", tags=["goals"])


# ============================================
# Request/Response Models
# ============================================

class GoalCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: str | None = Field(None, max_length=2000)
    target_date: datetime | None = None
    metadata: dict = Field(default_factory=dict)


class GoalUpdate(BaseModel):
    title: str | None = Field(None, min_length=3, max_length=200)
    description: str | None = Field(None, max_length=2000)
    target_date: datetime | None = None
    status: Literal["active", "paused", "completed", "abandoned"] | None = None
    metadata: dict | None = None


class GoalResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    title: str
    description: str | None
    target_date: datetime | None
    status: str
    metadata: dict
    created_at: datetime
    updated_at: datetime
    curriculum_count: int = 0
    progress: dict | None = None


class GoalListResponse(BaseModel):
    goals: list[GoalResponse]
    total: int
    active_count: int
    completed_count: int


# ============================================
# Dependencies
# ============================================

async def get_current_user(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> User:
    """Get current user (placeholder - implement auth)."""
    result = await session.execute(select(User).limit(1))
    user = result.scalar_one_or_none()

    if not user:
        from app.core.security import get_password_hash
        user = User(
            email="demo@example.com",
            name="Demo User",
            hashed_password=get_password_hash("demo123"),
            subscription_tier="max",
        )
        session.add(user)
        await session.commit()
        await session.refresh(user)

    return user


async def get_user_goal(
    goal_id: uuid.UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Goal:
    """Get goal and verify ownership."""
    result = await session.execute(
        select(Goal)
        .where(Goal.id == goal_id, Goal.user_id == user.id)
        .options(selectinload(Goal.curriculum_graphs))
    )
    goal = result.scalar_one_or_none()

    if not goal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Goal not found",
        )

    return goal


# ============================================
# Routes
# ============================================

@router.post("", response_model=GoalResponse, status_code=status.HTTP_201_CREATED)
async def create_goal(
    goal_data: GoalCreate,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Create a new learning goal."""
    # Check subscription limit
    result = await session.execute(
        select(func.count(Goal.id)).where(Goal.user_id == user.id, Goal.status == "active")
    )
    active_count = result.scalar() or 0

    limits = settings.SUBSCRIPTION_LIMITS.get(user.subscription_tier.value, settings.SUBSCRIPTION_LIMITS["free"])
    if active_count >= limits["goals"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Goal limit reached for {user.subscription_tier.value} tier ({limits['goals']} goals). Upgrade to create more.",
        )

    goal = Goal(
        user_id=user.id,
        title=goal_data.title,
        description=goal_data.description,
        target_date=goal_data.target_date,
        metadata=goal_data.metadata,
    )

    session.add(goal)
    await session.commit()
    await session.refresh(goal)

    return GoalResponse(
        id=goal.id,
        user_id=goal.user_id,
        title=goal.title,
        description=goal.description,
        target_date=goal.target_date,
        status=goal.status.value,
        metadata=goal.metadata,
        created_at=goal.created_at,
        updated_at=goal.updated_at,
        curriculum_count=0,
    )


@router.get("", response_model=GoalListResponse)
async def list_goals(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    status_filter: str | None = None,
    limit: int = 50,
    offset: int = 0,
):
    """List user's goals with optional filtering."""
    query = select(Goal).where(Goal.user_id == user.id)

    if status_filter:
        query = query.where(Goal.status == status_filter)

    query = query.order_by(Goal.updated_at.desc()).limit(limit).offset(offset)

    result = await session.execute(query)
    goals = result.scalars().all()

    # Get counts
    total_result = await session.execute(select(func.count(Goal.id)).where(Goal.user_id == user.id))
    total = total_result.scalar() or 0

    active_result = await session.execute(
        select(func.count(Goal.id)).where(Goal.user_id == user.id, Goal.status == "active")
    )
    active_count = active_result.scalar() or 0

    completed_result = await session.execute(
        select(func.count(Goal.id)).where(Goal.user_id == user.id, Goal.status == "completed")
    )
    completed_count = completed_result.scalar() or 0

    return GoalListResponse(
        goals=[
            GoalResponse(
                id=g.id,
                user_id=g.user_id,
                title=g.title,
                description=g.description,
                target_date=g.target_date,
                status=g.status.value,
                metadata=g.metadata,
                created_at=g.created_at,
                updated_at=g.updated_at,
                curriculum_count=len(g.curriculum_graphs),
            )
            for g in goals
        ],
        total=total,
        active_count=active_count,
        completed_count=completed_count,
    )


@router.get("/{goal_id}", response_model=GoalResponse)
async def get_goal(
    goal: Annotated[Goal, Depends(get_user_goal)],
):
    """Get a single goal by ID."""
    return GoalResponse(
        id=goal.id,
        user_id=goal.user_id,
        title=goal.title,
        description=goal.description,
        target_date=goal.target_date,
        status=goal.status.value,
        metadata=goal.metadata,
        created_at=goal.created_at,
        updated_at=goal.updated_at,
        curriculum_count=len(goal.curriculum_graphs),
    )


@router.patch("/{goal_id}", response_model=GoalResponse)
async def update_goal(
    goal_data: GoalUpdate,
    goal: Annotated[Goal, Depends(get_user_goal)],
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Update a goal."""
    update_data = goal_data.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        if field == "status" and value:
            goal.status = value
        elif hasattr(goal, field):
            setattr(goal, field, value)

    goal.updated_at = datetime.utcnow()
    await session.commit()
    await session.refresh(goal)

    return GoalResponse(
        id=goal.id,
        user_id=goal.user_id,
        title=goal.title,
        description=goal.description,
        target_date=goal.target_date,
        status=goal.status.value,
        metadata=goal.metadata,
        created_at=goal.created_at,
        updated_at=goal.updated_at,
        curriculum_count=len(goal.curriculum_graphs),
    )


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_goal(
    goal: Annotated[Goal, Depends(get_user_goal)],
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Delete a goal and all associated data."""
    await session.delete(goal)
    await session.commit()