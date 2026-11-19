"""
SQLAlchemy models for Personal AI Tutor.
Uses async SQLAlchemy 2.0 with UUIDs, JSONB, and proper indexing.
"""
import enum
import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    JSON,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import (
    DeclarativeBase,
    Mapped,
    mapped_column,
    relationship,
)

if TYPE_CHECKING:
    from .models import User, Goal, CurriculumGraph, NodeProgress


class Base(DeclarativeBase):
    """Base class with common conventions."""

    type_annotation_map = {
        dict: JSON,
        list: JSON,
    }


class TimestampMixin:
    """Mixin for created_at/updated_at timestamps."""

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class UUIDMixin:
    """Mixin for UUID primary key."""

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        nullable=False,
    )


# ============================================
# Enums
# ============================================

class SubscriptionTier(str, enum.Enum):
    FREE = "free"
    PRO = "pro"
    MAX = "max"


class SubscriptionStatus(str, enum.Enum):
    ACTIVE = "active"
    CANCELED = "canceled"
    PAST_DUE = "past_due"
    TRIALING = "trialing"


class GoalStatus(str, enum.Enum):
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"
    ABANDONED = "abandoned"


class NodeType(str, enum.Enum):
    CONCEPT = "concept"
    SKILL = "skill"
    MILESTONE = "milestone"
    PROJECT = "project"
    ASSESSMENT = "assessment"


class NodeStatus(str, enum.Enum):
    NOT_STARTED = "not_started"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    SKIPPED = "skipped"


class ExerciseType(str, enum.Enum):
    CODING = "coding"
    WRITING = "writing"
    MULTIPLE_CHOICE = "multiple_choice"
    PROJECT = "project"
    REFLECTION = "reflection"
    DEBUGGING = "debugging"


class ResourceType(str, enum.Enum):
    ARTICLE = "article"
    VIDEO = "video"
    COURSE = "course"
    DOCUMENTATION = "documentation"
    BOOK = "book"
    TOOL = "tool"
    OTHER = "other"


# ============================================
# Models
# ============================================

class User(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "users"

    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)

    subscription_tier: Mapped[SubscriptionTier] = mapped_column(
        Enum(SubscriptionTier),
        default=SubscriptionTier.FREE,
        nullable=False,
    )
    subscription_status: Mapped[SubscriptionStatus | None] = mapped_column(
        Enum(SubscriptionStatus),
        nullable=True,
    )
    stripe_customer_id: Mapped[str | None] = mapped_column(String(100), nullable=True, unique=True)

    # Relationships
    goals: Mapped[list["Goal"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    curriculum_graphs: Mapped[list["CurriculumGraph"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    node_progress: Mapped[list["NodeProgress"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    refresh_tokens: Mapped[list["RefreshToken"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return f"<User(id={self.id}, email={self.email}, tier={self.subscription_tier})>"


class RefreshToken(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "refresh_tokens"

    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    token_hash: Mapped[str] = mapped_column(String(255), nullable=False, unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(500), nullable=True)
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)

    user: Mapped["User"] = relationship(back_populates="refresh_tokens")

    __table_args__ = (
        Index("ix_refresh_tokens_user_expires", "user_id", "expires_at"),
    )


class Goal(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "goals"

    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    target_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[GoalStatus] = mapped_column(
        Enum(GoalStatus),
        default=GoalStatus.ACTIVE,
        nullable=False,
        index=True,
    )
    metadata: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    user: Mapped["User"] = relationship(back_populates="goals")
    curriculum_graphs: Mapped[list["CurriculumGraph"]] = relationship(
        back_populates="goal",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    node_progress: Mapped[list["NodeProgress"]] = relationship(
        back_populates="goal",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    __table_args__ = (
        Index("ix_goals_user_status", "user_id", "status"),
        Index("ix_goals_user_created", "user_id", "created_at"),
    )

    def __repr__(self) -> str:
        return f"<Goal(id={self.id}, user_id={self.user_id}, title={self.title}, status={self.status})>"


class CurriculumGraph(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "curriculum_graphs"

    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    goal_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("goals.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    nodes: Mapped[list[dict]] = mapped_column(JSON, default=list, nullable=False)
    edges: Mapped[list[dict]] = mapped_column(JSON, default=list, nullable=False)
    generation_params: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    generated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user: Mapped["User"] = relationship(back_populates="curriculum_graphs")
    goal: Mapped["Goal"] = relationship(back_populates="curriculum_graphs")

    __table_args__ = (
        UniqueConstraint("goal_id", "version", name="uq_curriculum_goal_version"),
        Index("ix_curriculum_user_goal", "user_id", "goal_id"),
    )

    def __repr__(self) -> str:
        return f"<CurriculumGraph(id={self.id}, goal_id={self.goal_id}, version={self.version}, nodes={len(self.nodes)})>"


class NodeProgress(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "node_progress"

    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    node_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), nullable=False, index=True)
    goal_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("goals.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    status: Mapped[NodeStatus] = mapped_column(
        Enum(NodeStatus),
        default=NodeStatus.NOT_STARTED,
        nullable=False,
        index=True,
    )
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    time_spent_minutes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    exercise_scores: Mapped[list[dict]] = mapped_column(JSON, default=list, nullable=False)
    self_assessment: Mapped[int | None] = mapped_column(Integer, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    user: Mapped["User"] = relationship(back_populates="node_progress")
    goal: Mapped["Goal"] = relationship(back_populates="node_progress")

    __table_args__ = (
        UniqueConstraint("user_id", "node_id", name="uq_node_progress_user_node"),
        Index("ix_node_progress_user_goal", "user_id", "goal_id"),
        Index("ix_node_progress_user_status", "user_id", "status"),
    )

    def __repr__(self) -> str:
        return f"<NodeProgress(user_id={self.user_id}, node_id={self.node_id}, status={self.status})>"


class KnowledgeChunk(UUIDMixin, TimestampMixin, Base):
    """Chunks of educational content for RAG retrieval."""
    __tablename__ = "knowledge_chunks"

    source_id: Mapped[str] = mapped_column(String(255), nullable=False, index=True)  # e.g., "mdn:javascript:arrays"
    source_type: Mapped[str] = mapped_column(String(50), nullable=False, index=True)  # "documentation", "course", "book"
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
    metadata: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    embedding: Mapped[list[float] | None] = mapped_column(JSON, nullable=True)  # Stored as JSON array for pgvector compat

    __table_args__ = (
        Index("ix_knowledge_source", "source_id", "chunk_index"),
        Index("ix_knowledge_type", "source_type"),
    )

    def __repr__(self) -> str:
        return f"<KnowledgeChunk(source={self.source_id}, chunk={self.chunk_index})>"