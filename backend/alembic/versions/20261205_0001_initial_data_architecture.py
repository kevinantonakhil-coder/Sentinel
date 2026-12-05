"""Initial SENTINEL data architecture (events, entities, relationships, provenance)

Revision ID: 20261205_0001
Revises:
Create Date: 2026-12-05 00:00:00+00:00
"""

from datetime import datetime, timezone
from typing import Sequence, Union
import uuid

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "20261205_0001"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    json_variant = sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql")

    op.create_table(
        "workspaces",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("slug", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("region", sa.String(length=64), nullable=False),
        sa.Column("retention_days", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("retention_days > 0", name="ck_workspaces_retention_positive"),
    )
    op.create_index("ix_workspaces_slug", "workspaces", ["slug"], unique=True)

    op.create_table(
        "schema_versions",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("standard", sa.String(length=32), nullable=False),
        sa.Column("version", sa.String(length=32), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("standard", "version", name="uq_schema_versions_standard_version"),
    )

    op.create_table(
        "data_sources",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "workspace_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("workspaces.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("vendor", sa.String(length=80), nullable=False),
        sa.Column("source_type", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("workspace_id", "name", name="uq_data_sources_workspace_name"),
    )
    op.create_index("ix_data_sources_workspace_id", "data_sources", ["workspace_id"])

    op.create_table(
        "security_events",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "workspace_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("workspaces.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "data_source_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("data_sources.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "schema_version_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("schema_versions.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("event_uid", sa.String(length=128), nullable=False),
        sa.Column("category_uid", sa.Integer(), nullable=False),
        sa.Column("class_uid", sa.Integer(), nullable=False),
        sa.Column("activity_id", sa.Integer(), nullable=False),
        sa.Column("type_uid", sa.Integer(), nullable=False),
        sa.Column("severity_id", sa.Integer(), nullable=False),
        sa.Column("status_id", sa.Integer(), nullable=False),
        sa.Column("event_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ingested_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("source_system", sa.String(length=120), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("metadata", json_variant, nullable=False),
        sa.Column("actor", json_variant, nullable=False),
        sa.Column("src_endpoint", json_variant, nullable=False),
        sa.Column("dst_endpoint", json_variant, nullable=False),
        sa.Column("cloud", json_variant, nullable=False),
        sa.Column("api", json_variant, nullable=False),
        sa.Column("file", json_variant, nullable=False),
        sa.Column("observables", json_variant, nullable=False),
        sa.Column("normalized_attributes", json_variant, nullable=False),
        sa.Column("unmapped", json_variant, nullable=False),
        sa.Column("raw_data", json_variant, nullable=False),
        sa.Column("processing_metadata", json_variant, nullable=False),
        sa.CheckConstraint("severity_id IN (0, 1, 2, 3, 4, 5, 6, 99)", name="ck_security_events_severity_id"),
        sa.CheckConstraint("category_uid >= 0", name="ck_security_events_category_uid"),
        sa.CheckConstraint("class_uid >= 0", name="ck_security_events_class_uid"),
        sa.CheckConstraint("type_uid >= 0", name="ck_security_events_type_uid"),
        sa.UniqueConstraint("workspace_id", "event_uid", name="uq_security_events_workspace_event_uid"),
    )
    op.create_index("ix_security_events_workspace_id", "security_events", ["workspace_id"])
    op.create_index("ix_security_events_data_source_id", "security_events", ["data_source_id"])
    op.create_index("ix_security_events_ws_time", "security_events", ["workspace_id", "event_time"])
    op.create_index(
        "ix_security_events_ws_class_sev",
        "security_events",
        ["workspace_id", "class_uid", "severity_id"],
    )
    op.create_index(
        "ix_security_events_observables_gin",
        "security_events",
        ["observables"],
        postgresql_using="gin",
    )
    op.create_index(
        "ix_security_events_unmapped_gin",
        "security_events",
        ["unmapped"],
        postgresql_using="gin",
    )

    op.create_table(
        "entities",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "workspace_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("workspaces.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("entity_type", sa.String(length=32), nullable=False),
        sa.Column("canonical_key", sa.String(length=512), nullable=False),
        sa.Column("display_name", sa.String(length=256), nullable=False),
        sa.Column("attributes", json_variant, nullable=False),
        sa.Column("provenance", json_variant, nullable=False),
        sa.Column("first_seen_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "entity_type IN ('user', 'host', 'ip', 'domain', 'file', 'cloud_resource', 'application', 'security_event', 'threat_indicator', 'investigation')",
            name="ck_entities_entity_type",
        ),
        sa.UniqueConstraint("workspace_id", "entity_type", "canonical_key", name="uq_entities_workspace_type_canonical_key"),
    )
    op.create_index("ix_entities_workspace_id", "entities", ["workspace_id"])
    op.create_index("ix_entities_ws_type_display", "entities", ["workspace_id", "entity_type", "display_name"])

    op.create_table(
        "entity_identifiers",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "workspace_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("workspaces.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "entity_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("entities.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("entity_type", sa.String(length=32), nullable=False),
        sa.Column("namespace", sa.String(length=128), nullable=False),
        sa.Column("identifier_type", sa.String(length=64), nullable=False),
        sa.Column("identifier_value", sa.String(length=512), nullable=False),
        sa.Column("source_system", sa.String(length=120), nullable=False),
        sa.Column("is_primary", sa.Boolean(), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
        sa.Column("first_seen_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("confidence >= 0.0 AND confidence <= 1.0", name="ck_entity_identifiers_confidence_range"),
        sa.UniqueConstraint(
            "workspace_id",
            "entity_type",
            "namespace",
            "identifier_type",
            "identifier_value",
            name="uq_entity_identifiers_scoped_value",
        ),
    )
    op.create_index("ix_entity_identifiers_workspace_id", "entity_identifiers", ["workspace_id"])
    op.create_index("ix_entity_identifiers_entity_id", "entity_identifiers", ["entity_id"])
    op.create_index(
        "ix_entity_identifiers_lookup",
        "entity_identifiers",
        ["workspace_id", "entity_type", "identifier_value"],
    )

    op.create_table(
        "entity_identity_history",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "workspace_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("workspaces.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "entity_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("entities.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("superseded_entity_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("decision", sa.String(length=40), nullable=False),
        sa.Column("namespace", sa.String(length=128), nullable=False),
        sa.Column("matched_identifier_type", sa.String(length=64), nullable=False),
        sa.Column("matched_identifier_value", sa.String(length=512), nullable=False),
        sa.Column("source_system", sa.String(length=120), nullable=False),
        sa.Column(
            "supporting_event_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("security_events.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_entity_identity_history_workspace_id", "entity_identity_history", ["workspace_id"])
    op.create_index("ix_entity_identity_history_entity_id", "entity_identity_history", ["entity_id"])
    op.create_index(
        "ix_identity_history_entity",
        "entity_identity_history",
        ["workspace_id", "entity_id", "recorded_at"],
    )

    op.create_table(
        "entity_relationships",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "workspace_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("workspaces.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "source_entity_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("entities.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "target_entity_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("entities.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("relationship_type", sa.String(length=48), nullable=False),
        sa.Column("assertion_type", sa.String(length=16), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
        sa.Column("first_observed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_observed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("provenance", sa.String(length=120), nullable=False),
        sa.Column("metadata", json_variant, nullable=False),
        sa.CheckConstraint("source_entity_id <> target_entity_id", name="ck_relationships_no_self_loop"),
        sa.CheckConstraint("assertion_type IN ('confirmed', 'inferred')", name="ck_relationships_assertion_type"),
        sa.CheckConstraint(
            "relationship_type IN ('authenticated_as', 'accessed', 'executed', 'communicated_with', 'triggered', 'associated_with', 'belongs_to', 'observed_on', 'investigated_in')",
            name="ck_relationships_type",
        ),
        sa.CheckConstraint("confidence >= 0.0 AND confidence <= 1.0", name="ck_relationships_confidence_range"),
        sa.UniqueConstraint(
            "workspace_id",
            "source_entity_id",
            "target_entity_id",
            "relationship_type",
            "assertion_type",
            name="uq_relationships_edge_unique",
        ),
    )
    op.create_index("ix_entity_relationships_workspace_id", "entity_relationships", ["workspace_id"])
    op.create_index("ix_relationships_ws_source", "entity_relationships", ["workspace_id", "source_entity_id"])
    op.create_index("ix_relationships_ws_target", "entity_relationships", ["workspace_id", "target_entity_id"])

    op.create_table(
        "relationship_evidence",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "workspace_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("workspaces.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "relationship_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("entity_relationships.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "event_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("security_events.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("evidence_type", sa.String(length=32), nullable=False),
        sa.Column("evidence_ref", sa.String(length=256), nullable=False),
        sa.Column("notes", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint(
            "relationship_id",
            "evidence_type",
            "evidence_ref",
            name="uq_relationship_evidence_ref",
        ),
    )
    op.create_index("ix_relationship_evidence_workspace_id", "relationship_evidence", ["workspace_id"])
    op.create_index("ix_relationship_evidence_relationship_id", "relationship_evidence", ["relationship_id"])
    op.create_index("ix_relationship_evidence_event", "relationship_evidence", ["workspace_id", "event_id"])

    # Seed initial active OCSF v1.3.0 schema definition
    schema_versions_table = sa.table(
        "schema_versions",
        sa.column("id", sa.Uuid(as_uuid=True)),
        sa.column("standard", sa.String()),
        sa.column("version", sa.String()),
        sa.column("description", sa.Text()),
        sa.column("is_active", sa.Boolean()),
        sa.column("created_at", sa.DateTime(timezone=True)),
    )
    op.bulk_insert(
        schema_versions_table,
        [
            {
                "id": uuid.UUID("00000000-0000-4000-8000-000000001300"),
                "standard": "OCSF",
                "version": "1.3.0",
                "description": "Open Cybersecurity Schema Framework v1.3 core event foundation",
                "is_active": True,
                "created_at": datetime(2026, 12, 5, 0, 0, 0, tzinfo=timezone.utc),
            }
        ],
    )


def downgrade() -> None:
    op.drop_index("ix_relationship_evidence_event", table_name="relationship_evidence")
    op.drop_index("ix_relationship_evidence_relationship_id", table_name="relationship_evidence")
    op.drop_index("ix_relationship_evidence_workspace_id", table_name="relationship_evidence")
    op.drop_table("relationship_evidence")

    op.drop_index("ix_relationships_ws_target", table_name="entity_relationships")
    op.drop_index("ix_relationships_ws_source", table_name="entity_relationships")
    op.drop_index("ix_entity_relationships_workspace_id", table_name="entity_relationships")
    op.drop_table("entity_relationships")

    op.drop_index("ix_identity_history_entity", table_name="entity_identity_history")
    op.drop_index("ix_entity_identity_history_entity_id", table_name="entity_identity_history")
    op.drop_index("ix_entity_identity_history_workspace_id", table_name="entity_identity_history")
    op.drop_table("entity_identity_history")

    op.drop_index("ix_entity_identifiers_lookup", table_name="entity_identifiers")
    op.drop_index("ix_entity_identifiers_entity_id", table_name="entity_identifiers")
    op.drop_index("ix_entity_identifiers_workspace_id", table_name="entity_identifiers")
    op.drop_table("entity_identifiers")

    op.drop_index("ix_entities_ws_type_display", table_name="entities")
    op.drop_index("ix_entities_workspace_id", table_name="entities")
    op.drop_table("entities")

    op.drop_index("ix_security_events_unmapped_gin", table_name="security_events")
    op.drop_index("ix_security_events_observables_gin", table_name="security_events")
    op.drop_index("ix_security_events_ws_class_sev", table_name="security_events")
    op.drop_index("ix_security_events_ws_time", table_name="security_events")
    op.drop_index("ix_security_events_data_source_id", table_name="security_events")
    op.drop_index("ix_security_events_workspace_id", table_name="security_events")
    op.drop_table("security_events")

    op.drop_index("ix_data_sources_workspace_id", table_name="data_sources")
    op.drop_table("data_sources")

    op.drop_table("schema_versions")

    op.drop_index("ix_workspaces_slug", table_name="workspaces")
    op.drop_table("workspaces")
