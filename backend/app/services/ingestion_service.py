from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.errors import ConflictError, ResourceNotFoundError
from ..models.entity import Entity
from ..models.event import SecurityEvent
from ..models.workspace import DataSource, SchemaVersion, Workspace
from ..normalizers.ocsf import normalize_raw_event_to_ocsf
from ..schemas.event import EventIngestRequest
from .entity_resolver import EntityResolver, extract_entity_candidates
from .relationship_service import build_confirmed_relationships_for_event


def _get_or_create_active_schema_version(db: Session) -> SchemaVersion:
    stmt = select(SchemaVersion).where(
        SchemaVersion.standard == "OCSF",
        SchemaVersion.version == settings.default_ocsf_version,
    )
    sv = db.execute(stmt).scalar_one_or_none()
    if sv is not None:
        return sv

    sv = SchemaVersion(
        standard="OCSF",
        version=settings.default_ocsf_version,
        description="Open Cybersecurity Schema Framework v1.3",
        is_active=True,
    )
    db.add(sv)
    db.flush()
    return sv


def ingest_event(db: Session, payload: EventIngestRequest) -> tuple[SecurityEvent, list[Entity], int]:
    """
    Validates tenant boundaries, normalizes the raw event into OCSF v1.3,
    persists the immutable `SecurityEvent`, resolves canonical entities via Option A,
    and constructs confirmed `EntityRelationship` edges backed by `RelationshipEvidence`.
    """
    workspace = db.get(Workspace, payload.workspace_id)
    if workspace is None:
        raise ResourceNotFoundError("Workspace", str(payload.workspace_id))

    if payload.data_source_id is not None:
        data_source = db.get(DataSource, payload.data_source_id)
        if data_source is None or data_source.workspace_id != payload.workspace_id:
            raise ResourceNotFoundError("DataSource", str(payload.data_source_id))

    schema_version = _get_or_create_active_schema_version(db)
    norm = normalize_raw_event_to_ocsf(
        raw_event=payload.raw_event,
        source_system=payload.source_system,
        source_category=payload.source_category,
    )

    duplicate_stmt = select(SecurityEvent.id).where(
        SecurityEvent.workspace_id == payload.workspace_id,
        SecurityEvent.event_uid == norm.event_uid,
    )
    if db.execute(duplicate_stmt).scalar_one_or_none() is not None:
        raise ConflictError(
            code="duplicate_event",
            message=f"Event with event_uid '{norm.event_uid}' already exists in workspace '{payload.workspace_id}'.",
        )

    event = SecurityEvent(
        workspace_id=payload.workspace_id,
        data_source_id=payload.data_source_id,
        schema_version_id=schema_version.id,
        event_uid=norm.event_uid,
        category_uid=norm.category_uid,
        class_uid=norm.class_uid,
        activity_id=norm.activity_id,
        type_uid=norm.type_uid,
        severity_id=norm.severity_id,
        status_id=norm.status_id,
        event_time=norm.event_time,
        source_system=norm.source_system,
        message=norm.message,
        metadata_json=norm.metadata_json,
        actor=norm.actor,
        src_endpoint=norm.src_endpoint,
        dst_endpoint=norm.dst_endpoint,
        cloud=norm.cloud,
        api=norm.api,
        file_obj=norm.file_obj,
        observables=norm.observables,
        normalized_attributes=norm.normalized_attributes,
        unmapped=norm.unmapped,
        raw_data=norm.raw_data,
        processing_metadata=norm.processing_metadata,
    )
    db.add(event)
    db.flush()

    resolver = EntityResolver()
    candidates = extract_entity_candidates(norm, event.id)
    resolved_by_role: dict[str, Entity] = {}
    resolved_entities: list[Entity] = []
    seen_entity_ids = set()

    for candidate in candidates:
        entity = resolver.resolve_candidate(
            db=db,
            workspace_id=payload.workspace_id,
            candidate=candidate,
            observed_at=norm.event_time,
            supporting_event_id=event.id,
        )
        resolved_by_role[candidate.role_in_event] = entity
        if entity.id not in seen_entity_ids:
            seen_entity_ids.add(entity.id)
            resolved_entities.append(entity)

    created_relationships = build_confirmed_relationships_for_event(
        db=db,
        workspace_id=payload.workspace_id,
        event=event,
        ocsf_event=norm,
        resolved_by_role=resolved_by_role,
    )

    db.commit()
    db.refresh(event)
    return event, resolved_entities, created_relationships
