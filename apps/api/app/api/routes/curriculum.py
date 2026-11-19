"""
Curriculum API routes - generate, retrieve, and manage curriculum graphs.
"""
import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.agents.curriculum_agent import generate_curriculum_graph
from app.config import settings
from app.db.models import CurriculumGraph, Goal, NodeProgress, User
from app.db.session import get_session

router = APIRouter(prefix="/curriculum", tags=["curriculum"])


# ============================================
# Request/Response Models
# ============================================

class GenerateCurriculumRequest(BaseModel):
    goal_id: uuid.UUID
    user_background: str | None = Field(None, max_length=3000)
    learning_style: Literal["visual", "hands_on", "reading", "mixed"] = "mixed"
    hours_per_week: int = Field(10, ge=1, le=40)
    budget: Literal["free", "low", "medium", "unlimited"] = "free"
    preferences: dict = Field(default_factory=dict)
    regeneration: bool = False
    feedback: str | None = Field(None, max_length=2000)


class GenerateCurriculumResponse(BaseModel):
    curriculum_id: uuid.UUID
    goal_id: uuid.UUID
    version: int
    nodes: list[dict]
    edges: list[dict]
    generated_at: datetime
    generation_metadata: dict


class CurriculumNodeResponse(BaseModel):
    id: uuid.UUID
    title: str
    description: str
    type: str
    difficulty: int
    estimated_hours: float
    order: int
    prerequisites: list[uuid.UUID]
    resources: list[dict]
    exercises: list[dict]


class CurriculumGraphResponse(BaseModel):
    id: uuid.UUID
    goal_id: uuid.UUID
    version: int
    nodes: list[CurriculumNodeResponse]
    edges: list[dict]
    generated_at: datetime
    generation_params: dict


class NodeProgressUpdate(BaseModel):
    status: Literal["not_started", "in_progress", "completed", "skipped"]
    time_spent_minutes: int | None = None
    self_assessment: int | None = Field(None, ge=1, le=10)
    notes: str | None = None
    exercise_scores: list[dict] | None = None


class NodeProgressResponse(BaseModel):
    id: uuid.UUID
    node_id: uuid.UUID
    goal_id: uuid.UUID
    status: str
    started_at: datetime | None
    completed_at: datetime | None
    time_spent_minutes: int
    exercise_scores: list[dict]
    self_assessment: int | None
    notes: str | None
    updated_at: datetime


# ============================================
# Dependencies
# ============================================

async def get_current_user(
    request: Request,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> User:
    """Extract user from JWT token (placeholder - implement auth)."""
    # TODO: Implement proper JWT validation
    # For now, return first user or create demo user
    result = await session.execute(select(User).limit(1))
    user = result.scalar_one_or_none()

    if not user:
        # Create demo user for development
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
    """Verify goal exists and belongs to user."""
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

@router.post("/generate", response_model=GenerateCurriculumResponse, status_code=status.HTTP_201_CREATED)
async def generate_curriculum(
    request: GenerateCurriculumRequest,
    goal: Annotated[Goal, Depends(get_user_goal)],
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """
    Generate a personalized curriculum graph for a goal.

    This is the core AI feature - uses LangGraph agent to create
    a pedagogically-sound curriculum with prerequisites, resources,
    exercises, and milestones.
    """
    # Check subscription limits for regenerations
    if request.regeneration:
        # TODO: Check monthly regeneration limit based on tier
        pass

    # Get the latest curriculum version if regenerating
    version = 1
    if request.regeneration and goal.curriculum_graphs:
        version = max(g.version for g in goal.curriculum_graphs) + 1

    # Generate curriculum using AI agent
    state = await generate_curriculum_graph(
        goal_title=goal.title,
        goal_description=goal.description,
        user_background=request.user_background,
        learning_style=request.learning_style,
        hours_per_week=request.hours_per_week,
        budget=request.budget,
        preferences=request.preferences,
    )

    if state.errors:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"message": "Curriculum generation failed", "errors": state.errors},
        )

    # Create curriculum graph record
    curriculum = CurriculumGraph(
        user_id=user.id,
        goal_id=goal.id,
        version=version,
        nodes=state.curriculum_nodes,
        edges=state.curriculum_edges,
        generation_params=state.generation_metadata,
    )

    session.add(curriculum)

    # Initialize node progress records
    for node in state.curriculum_nodes:
        progress = NodeProgress(
            user_id=user.id,
            node_id=uuid.UUID(node["id"]),
            goal_id=goal.id,
            status="not_started",
        )
        session.add(progress)

    await session.commit()
    await session.refresh(curriculum)

    return GenerateCurriculumResponse(
        curriculum_id=curriculum.id,
        goal_id=curriculum.goal_id,
        version=curriculum.version,
        nodes=curriculum.nodes,
        edges=curriculum.edges,
        generated_at=curriculum.generated_at,
        generation_metadata=curriculum.generation_params,
    )


@router.get("/{curriculum_id}", response_model=CurriculumGraphResponse)
async def get_curriculum(
    curriculum_id: uuid.UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Get a curriculum graph by ID."""
    result = await session.execute(
        select(CurriculumGraph)
        .where(CurriculumGraph.id == curriculum_id, CurriculumGraph.user_id == user.id)
    )
    curriculum = result.scalar_one_or_none()

    if not curriculum:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Curriculum not found",
        )

    # Convert nodes to response format
    nodes_response = [
        CurriculumNodeResponse(
            id=uuid.UUID(node["id"]),
            title=node["title"],
            description=node["description"],
            type=node["type"],
            difficulty=node["difficulty"],
            estimated_hours=node["estimatedHours"],
            order=node["order"],
            prerequisites=[uuid.UUID(p) for p in node.get("prerequisites", [])],
            resources=node.get("resources", []),
            exercises=node.get("exercises", []),
        )
        for node in curriculum.nodes
    ]

    return CurriculumGraphResponse(
        id=curriculum.id,
        goal_id=curriculum.goal_id,
        version=curriculum.version,
        nodes=nodes_response,
        edges=curriculum.edges,
        generated_at=curriculum.generated_at,
        generation_params=curriculum.generation_params,
    )


@router.get("/goal/{goal_id}/latest", response_model=CurriculumGraphResponse)
async def get_latest_curriculum_for_goal(
    goal: Annotated[Goal, Depends(get_user_goal)],
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Get the latest curriculum version for a goal."""
    if not goal.curriculum_graphs:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No curriculum generated for this goal yet",
        )

    latest = max(goal.curriculum_graphs, key=lambda g: g.version)

    nodes_response = [
        CurriculumNodeResponse(
            id=uuid.UUID(node["id"]),
            title=node["title"],
            description=node["description"],
            type=node["type"],
            difficulty=node["difficulty"],
            estimated_hours=node["estimatedHours"],
            order=node["order"],
            prerequisites=[uuid.UUID(p) for p in node.get("prerequisites", [])],
            resources=node.get("resources", []),
            exercises=node.get("exercises", []),
        )
        for node in latest.nodes
    ]

    return CurriculumGraphResponse(
        id=latest.id,
        goal_id=latest.goal_id,
        version=latest.version,
        nodes=nodes_response,
        edges=latest.edges,
        generated_at=latest.generated_at,
        generation_params=latest.generation_params,
    )


@router.get("/goal/{goal_id}/versions", response_model=list[CurriculumGraphResponse])
async def get_curriculum_versions(
    goal: Annotated[Goal, Depends(get_user_goal)],
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Get all curriculum versions for a goal."""
    result = await session.execute(
        select(CurriculumGraph)
        .where(CurriculumGraph.goal_id == goal.id)
        .order_by(CurriculumGraph.version.desc())
    )
    curriculums = result.scalars().all()

    return [
        CurriculumGraphResponse(
            id=c.id,
            goal_id=c.goal_id,
            version=c.version,
            nodes=[
                CurriculumNodeResponse(
                    id=uuid.UUID(node["id"]),
                    title=node["title"],
                    description=node["description"],
                    type=node["type"],
                    difficulty=node["difficulty"],
                    estimated_hours=node["estimatedHours"],
                    order=node["order"],
                    prerequisites=[uuid.UUID(p) for p in node.get("prerequisites", [])],
                    resources=node.get("resources", []),
                    exercises=node.get("exercises", []),
                )
                for node in c.nodes
            ],
            edges=c.edges,
            generated_at=c.generated_at,
            generation_params=c.generation_params,
        )
        for c in curriculums
    ]


@router.patch("/progress/{node_id}", response_model=NodeProgressResponse)
async def update_node_progress(
    node_id: uuid.UUID,
    update: NodeProgressUpdate,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Update progress on a curriculum node."""
    result = await session.execute(
        select(NodeProgress)
        .where(NodeProgress.user_id == user.id, NodeProgress.node_id == node_id)
    )
    progress = result.scalar_one_or_none()

    if not progress:
        # Create if doesn't exist
        progress = NodeProgress(
            user_id=user.id,
            node_id=node_id,
            goal_id=update.goal_id if hasattr(update, 'goal_id') else None,  # type: ignore
        )
        session.add(progress)

    # Update fields
    if update.status:
        progress.status = update.status
        if update.status == "in_progress" and not progress.started_at:
            progress.started_at = datetime.utcnow()
        elif update.status == "completed" and not progress.completed_at:
            progress.completed_at = datetime.utcnow()

    if update.time_spent_minutes is not None:
        progress.time_spent_minutes += update.time_spent_minutes

    if update.self_assessment is not None:
        progress.self_assessment = update.self_assessment

    if update.notes is not None:
        progress.notes = update.notes

    if update.exercise_scores is not None:
        progress.exercise_scores = update.exercise_scores

    progress.updated_at = datetime.utcnow()

    await session.commit()
    await session.refresh(progress)

    return NodeProgressResponse(
        id=progress.id,
        node_id=progress.node_id,
        goal_id=progress.goal_id,
        status=progress.status.value,
        started_at=progress.started_at,
        completed_at=progress.completed_at,
        time_spent_minutes=progress.time_spent_minutes,
        exercise_scores=progress.exercise_scores,
        self_assessment=progress.self_assessment,
        notes=progress.notes,
        updated_at=progress.updated_at,
    )


@router.get("/goal/{goal_id}/progress")
async def get_goal_progress(
    goal: Annotated[Goal, Depends(get_user_goal)],
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Get aggregated progress for a goal."""
    # Get all node progress for this goal
    result = await session.execute(
        select(NodeProgress)
        .where(NodeProgress.user_id == user.id, NodeProgress.goal_id == goal.id)
    )
    progress_records = result.scalars().all()

    # Get latest curriculum to know total nodes
    latest_curriculum = None
    if goal.curriculum_graphs:
        latest_curriculum = max(goal.curriculum_graphs, key=lambda g: g.version)

    nodes_total = len(latest_curriculum.nodes) if latest_curriculum else 0
    nodes_completed = sum(1 for p in progress_records if p.status == "completed")
    hours_spent = sum(p.time_spent_minutes for p in progress_records) / 60

    # Calculate streak (simplified)
    completed_dates = sorted([
        p.completed_at.date() for p in progress_records
        if p.completed_at and p.status == "completed"
    ])

    current_streak = 0
    longest_streak = 0
    if completed_dates:
        from datetime import date, timedelta
        streak = 1
        for i in range(1, len(completed_dates)):
            if completed_dates[i] - completed_dates[i-1] <= timedelta(days=1):
                streak += 1
            else:
                streak = 1
            longest_streak = max(longest_streak, streak)
        current_streak = streak if completed_dates[-1] >= date.today() - timedelta(days=1) else 0

    # Next milestone
    next_milestone = None
    if latest_curriculum:
        for node in sorted(latest_curriculum.nodes, key=lambda n: n["order"]):
            node_progress = next((p for p in progress_records if str(p.node_id) == node["id"]), None)
            if not node_progress or node_progress.status != "completed":
                next_milestone = {
                    "node_id": node["id"],
                    "title": node["title"],
                    "estimated_date": (datetime.utcnow()).isoformat(),  # TODO: calculate
                }
                break

    return {
        "goal_id": str(goal.id),
        "overall_progress": nodes_completed / nodes_total if nodes_total > 0 else 0,
        "nodes_completed": nodes_completed,
        "nodes_total": nodes_total,
        "hours_spent": hours_spent,
        "estimated_hours_remaining": sum(
            n["estimatedHours"] for n in (latest_curriculum.nodes if latest_curriculum else [])
            if not any(p.node_id == uuid.UUID(n["id"]) and p.status == "completed" for p in progress_records)
        ),
        "current_streak_days": current_streak,
        "longest_streak_days": longest_streak,
        "last_activity_at": max((p.updated_at for p in progress_records), default=None),
        "next_milestone": next_milestone,
    }