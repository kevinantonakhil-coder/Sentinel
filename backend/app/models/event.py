from datetime import datetime, timezone
import uuid
from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from ..db.base import Base, JSONBVariant


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class SecurityEvent(Base):
    __tablename__ = "security_events"
    __table_args__ = (
        CheckConstraint(
            "severity_id IN (0, 1, 2, 3, 4, 5, 6, 99)",
            name="ck_security_events_severity_id",
        ),
        CheckConstraint("category_uid >= 0", name="ck_security_events_category_uid"),
        CheckConstraint("class_uid >= 0", name="ck_security_events_class_uid"),
        CheckConstraint("type_uid >= 0", name="ck_security_events_type_uid"),
        UniqueConstraint("workspace_id", "event_uid", name="uq_security_events_workspace_event_uid"),
        Index("ix_security_events_ws_time", "workspace_id", "event_time"),
        Index("ix_security_events_ws_class_sev", "workspace_id", "class_uid", "severity_id"),
        Index(
            "ix_security_events_observables_gin",
            "observables",
            postgresql_using="gin",
        ),
        Index(
            "ix_security_events_unmapped_gin",
            "unmapped",
            postgresql_using="gin",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True
    )
    data_source_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("data_sources.id", ondelete="SET NULL"), nullable=True, index=True
    )
    schema_version_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("schema_versions.id", ondelete="RESTRICT"), nullable=False
    )

    event_uid: Mapped[str] = mapped_column(String(128), nullable=False)
    category_uid: Mapped[int] = mapped_column(Integer, nullable=False)
    class_uid: Mapped[int] = mapped_column(Integer, nullable=False)
    activity_id: Mapped[int] = mapped_column(Integer, nullable=False)
    type_uid: Mapped[int] = mapped_column(Integer, nullable=False)
    severity_id: Mapped[int] = mapped_column(Integer, nullable=False)
    status_id: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    event_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ingested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    source_system: Mapped[str] = mapped_column(String(120), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False, default="")

    metadata_json: Mapped[dict] = mapped_column("metadata", JSONBVariant, nullable=False, default=dict)
    actor: Mapped[dict] = mapped_column(JSONBVariant, nullable=False, default=dict)
    src_endpoint: Mapped[dict] = mapped_column(JSONBVariant, nullable=False, default=dict)
    dst_endpoint: Mapped[dict] = mapped_column(JSONBVariant, nullable=False, default=dict)
    cloud: Mapped[dict] = mapped_column(JSONBVariant, nullable=False, default=dict)
    api: Mapped[dict] = mapped_column(JSONBVariant, nullable=False, default=dict)
    file_obj: Mapped[dict] = mapped_column("file", JSONBVariant, nullable=False, default=dict)
    observables: Mapped[list] = mapped_column(JSONBVariant, nullable=False, default=list)
    normalized_attributes: Mapped[dict] = mapped_column(JSONBVariant, nullable=False, default=dict)
    unmapped: Mapped[dict] = mapped_column(JSONBVariant, nullable=False, default=dict)
    raw_data: Mapped[dict] = mapped_column(JSONBVariant, nullable=False, default=dict)
    processing_metadata: Mapped[dict] = mapped_column(JSONBVariant, nullable=False, default=dict)
