from datetime import datetime, timezone
import uuid
from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..db.base import Base, JSONBVariant


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


ALLOWED_RELATIONSHIP_TYPES = (
    "authenticated_as",
    "accessed",
    "executed",
    "communicated_with",
    "triggered",
    "associated_with",
    "belongs_to",
    "observed_on",
    "investigated_in",
)


class EntityRelationship(Base):
    __tablename__ = "entity_relationships"
    __table_args__ = (
        CheckConstraint("source_entity_id <> target_entity_id", name="ck_relationships_no_self_loop"),
        CheckConstraint(
            "assertion_type IN ('confirmed', 'inferred')",
            name="ck_relationships_assertion_type",
        ),
        CheckConstraint(
            f"relationship_type IN {ALLOWED_RELATIONSHIP_TYPES!r}",
            name="ck_relationships_type",
        ),
        CheckConstraint(
            "confidence >= 0.0 AND confidence <= 1.0",
            name="ck_relationships_confidence_range",
        ),
        UniqueConstraint(
            "workspace_id",
            "source_entity_id",
            "target_entity_id",
            "relationship_type",
            "assertion_type",
            name="uq_relationships_edge_unique",
        ),
        Index("ix_relationships_ws_source", "workspace_id", "source_entity_id"),
        Index("ix_relationships_ws_target", "workspace_id", "target_entity_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_entity_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("entities.id", ondelete="CASCADE"), nullable=False
    )
    target_entity_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("entities.id", ondelete="CASCADE"), nullable=False
    )
    relationship_type: Mapped[str] = mapped_column(String(48), nullable=False)
    assertion_type: Mapped[str] = mapped_column(String(16), nullable=False, default="confirmed")
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    first_observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    last_observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    provenance: Mapped[str] = mapped_column(String(120), nullable=False)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONBVariant, nullable=False, default=dict)

    evidence_items: Mapped[list["RelationshipEvidence"]] = relationship(
        back_populates="relationship", cascade="all, delete-orphan"
    )


class RelationshipEvidence(Base):
    __tablename__ = "relationship_evidence"
    __table_args__ = (
        UniqueConstraint(
            "relationship_id",
            "evidence_type",
            "evidence_ref",
            name="uq_relationship_evidence_ref",
        ),
        Index("ix_relationship_evidence_event", "workspace_id", "event_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True
    )
    relationship_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("entity_relationships.id", ondelete="CASCADE"), nullable=False, index=True
    )
    event_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("security_events.id", ondelete="SET NULL"), nullable=True
    )
    evidence_type: Mapped[str] = mapped_column(String(32), nullable=False, default="security_event")
    evidence_ref: Mapped[str] = mapped_column(String(256), nullable=False)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    relationship: Mapped[EntityRelationship] = relationship(back_populates="evidence_items")
