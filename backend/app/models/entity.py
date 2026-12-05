from datetime import datetime, timezone
import uuid
from sqlalchemy import (
    Boolean,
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


ALLOWED_ENTITY_TYPES = (
    "user",
    "host",
    "ip",
    "domain",
    "file",
    "cloud_resource",
    "application",
    "security_event",
    "threat_indicator",
    "investigation",
)


class Entity(Base):
    __tablename__ = "entities"
    __table_args__ = (
        CheckConstraint(
            f"entity_type IN {ALLOWED_ENTITY_TYPES!r}",
            name="ck_entities_entity_type",
        ),
        UniqueConstraint(
            "workspace_id",
            "entity_type",
            "canonical_key",
            name="uq_entities_workspace_type_canonical_key",
        ),
        Index("ix_entities_ws_type_display", "workspace_id", "entity_type", "display_name"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True
    )
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False)
    canonical_key: Mapped[str] = mapped_column(String(512), nullable=False)
    display_name: Mapped[str] = mapped_column(String(256), nullable=False)
    attributes: Mapped[dict] = mapped_column(JSONBVariant, nullable=False, default=dict)
    provenance: Mapped[dict] = mapped_column(JSONBVariant, nullable=False, default=dict)
    first_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    identifiers: Mapped[list["EntityIdentifier"]] = relationship(
        back_populates="entity", cascade="all, delete-orphan"
    )
    identity_history: Mapped[list["EntityIdentityHistory"]] = relationship(
        back_populates="entity",
        foreign_keys="EntityIdentityHistory.entity_id",
        cascade="all, delete-orphan",
    )


class EntityIdentifier(Base):
    __tablename__ = "entity_identifiers"
    __table_args__ = (
        CheckConstraint(
            "confidence >= 0.0 AND confidence <= 1.0",
            name="ck_entity_identifiers_confidence_range",
        ),
        UniqueConstraint(
            "workspace_id",
            "entity_type",
            "namespace",
            "identifier_type",
            "identifier_value",
            name="uq_entity_identifiers_scoped_value",
        ),
        Index("ix_entity_identifiers_lookup", "workspace_id", "entity_type", "identifier_value"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True
    )
    entity_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("entities.id", ondelete="CASCADE"), nullable=False, index=True
    )
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False)
    namespace: Mapped[str] = mapped_column(String(128), nullable=False)
    identifier_type: Mapped[str] = mapped_column(String(64), nullable=False)
    identifier_value: Mapped[str] = mapped_column(String(512), nullable=False)
    source_system: Mapped[str] = mapped_column(String(120), nullable=False)
    is_primary: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    first_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    entity: Mapped[Entity] = relationship(back_populates="identifiers")


class EntityIdentityHistory(Base):
    __tablename__ = "entity_identity_history"
    __table_args__ = (
        Index("ix_identity_history_entity", "workspace_id", "entity_id", "recorded_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True
    )
    entity_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("entities.id", ondelete="CASCADE"), nullable=False, index=True
    )
    superseded_entity_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    decision: Mapped[str] = mapped_column(String(40), nullable=False)
    namespace: Mapped[str] = mapped_column(String(128), nullable=False)
    matched_identifier_type: Mapped[str] = mapped_column(String(64), nullable=False)
    matched_identifier_value: Mapped[str] = mapped_column(String(512), nullable=False)
    source_system: Mapped[str] = mapped_column(String(120), nullable=False)
    supporting_event_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("security_events.id", ondelete="SET NULL"), nullable=True
    )
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    entity: Mapped[Entity] = relationship(
        back_populates="identity_history",
        foreign_keys=[entity_id],
    )
