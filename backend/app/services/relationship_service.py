from datetime import datetime, timezone
from typing import Any
import uuid
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.errors import PayloadValidationError, ResourceNotFoundError
from ..models.entity import Entity
from ..models.event import SecurityEvent
from ..models.relationship import (
    ALLOWED_RELATIONSHIP_TYPES,
    EntityRelationship,
    RelationshipEvidence,
)
from ..normalizers.ocsf import NormalizedOCSFEvent


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def record_relationship_with_evidence(
    db: Session,
    workspace_id: uuid.UUID,
    source_entity: Entity,
    target_entity: Entity,
    relationship_type: str,
    assertion_type: str,
    confidence: float,
    observed_at: datetime,
    provenance: str,
    event_id: uuid.UUID | None = None,
    evidence_type: str = "security_event",
    evidence_ref: str | None = None,
    notes: str = "",
    metadata: dict[str, Any] | None = None,
) -> tuple[EntityRelationship, bool]:
    """
    Creates or updates a directed relationship between two entities in the same workspace
    and attaches mandatory supporting evidence in `relationship_evidence`.
    """
    if source_entity.workspace_id != workspace_id:
        raise ResourceNotFoundError("Entity", str(source_entity.id))
    if target_entity.workspace_id != workspace_id:
        raise ResourceNotFoundError("Entity", str(target_entity.id))
    if source_entity.id == target_entity.id:
        raise PayloadValidationError(
            "Self-referential relationships are not permitted.",
            details=[{"field": "target_entity_id", "reason": "Cannot equal source_entity_id"}],
        )
    if relationship_type not in ALLOWED_RELATIONSHIP_TYPES:
        raise PayloadValidationError(
            f"Unsupported relationship_type '{relationship_type}'.",
            details=[{"field": "relationship_type", "reason": "Not in allowed vocabulary"}],
        )
    if assertion_type not in ("confirmed", "inferred"):
        raise PayloadValidationError(
            f"Unsupported assertion_type '{assertion_type}'.",
            details=[{"field": "assertion_type", "reason": "Must be 'confirmed' or 'inferred'"}],
        )
    if not (0.0 <= confidence <= 1.0):
        raise PayloadValidationError(
            "Relationship confidence must be between 0.0 and 1.0.",
            details=[{"field": "confidence", "reason": "Out of [0.0, 1.0] bounds"}],
        )

    resolved_ref = evidence_ref or (str(event_id) if event_id is not None else "")
    if not resolved_ref.strip():
        raise PayloadValidationError(
            "Every relationship must include at least one supporting evidence reference.",
            details=[{"field": "evidence_ref", "reason": "Missing supporting evidence"}],
        )

    obs_utc = _ensure_utc(observed_at)
    stmt = select(EntityRelationship).where(
        EntityRelationship.workspace_id == workspace_id,
        EntityRelationship.source_entity_id == source_entity.id,
        EntityRelationship.target_entity_id == target_entity.id,
        EntityRelationship.relationship_type == relationship_type,
        EntityRelationship.assertion_type == assertion_type,
    )
    rel = db.execute(stmt).scalar_one_or_none()
    created = False

    if rel is None:
        rel = EntityRelationship(
            workspace_id=workspace_id,
            source_entity_id=source_entity.id,
            target_entity_id=target_entity.id,
            relationship_type=relationship_type,
            assertion_type=assertion_type,
            confidence=confidence,
            first_observed_at=obs_utc,
            last_observed_at=obs_utc,
            provenance=provenance,
            metadata_json=metadata or {},
        )
        db.add(rel)
        db.flush()
        created = True
    else:
        rel.first_observed_at = min(_ensure_utc(rel.first_observed_at), obs_utc)
        rel.last_observed_at = max(_ensure_utc(rel.last_observed_at), obs_utc)
        rel.confidence = max(float(rel.confidence), confidence)
        if metadata:
            merged = dict(rel.metadata_json or {})
            merged.update(metadata)
            rel.metadata_json = merged

    ev_stmt = select(RelationshipEvidence).where(
        RelationshipEvidence.relationship_id == rel.id,
        RelationshipEvidence.evidence_type == evidence_type,
        RelationshipEvidence.evidence_ref == resolved_ref,
    )
    if db.execute(ev_stmt).scalar_one_or_none() is None:
        db.add(
            RelationshipEvidence(
                workspace_id=workspace_id,
                relationship_id=rel.id,
                event_id=event_id,
                evidence_type=evidence_type,
                evidence_ref=resolved_ref,
                notes=notes,
            )
        )
        db.flush()

    return rel, created


def build_confirmed_relationships_for_event(
    db: Session,
    workspace_id: uuid.UUID,
    event: SecurityEvent,
    ocsf_event: NormalizedOCSFEvent,
    resolved_by_role: dict[str, Entity],
) -> int:
    """
    Creates confirmed entity relationships directly evidenced by a single
    normalized security event. Does not fabricate edges unsupported by telemetry.
    """
    created_count = 0
    provenance = f"event_ingestion:{ocsf_event.source_system}"
    obs_at = ocsf_event.event_time
    event_entity = resolved_by_role.get("event")
    actor_user = resolved_by_role.get("actor_user")
    src_host = resolved_by_role.get("src_host")
    src_ip = resolved_by_role.get("src_ip")
    dst_domain = resolved_by_role.get("dst_domain")
    cloud_resource = resolved_by_role.get("cloud_resource")
    file_entity = resolved_by_role.get("file")

    def _link(src: Entity | None, dst: Entity | None, rel_type: str, notes: str) -> None:
        nonlocal created_count
        if src is None or dst is None or src.id == dst.id:
            return
        _, is_new = record_relationship_with_evidence(
            db=db,
            workspace_id=workspace_id,
            source_entity=src,
            target_entity=dst,
            relationship_type=rel_type,
            assertion_type="confirmed",
            confidence=1.0,
            observed_at=obs_at,
            provenance=provenance,
            event_id=event.id,
            evidence_type="security_event",
            evidence_ref=str(event.id),
            notes=notes,
            metadata={"class_uid": ocsf_event.class_uid, "source_system": ocsf_event.source_system},
        )
        if is_new:
            created_count += 1

    # Actor/Host -> Security Event
    if actor_user is not None and event_entity is not None:
        _link(actor_user, event_entity, "triggered", "Actor user triggered security event.")
    elif src_host is not None and event_entity is not None:
        _link(src_host, event_entity, "triggered", "Host activity triggered security event.")
    elif src_ip is not None and event_entity is not None:
        _link(src_ip, event_entity, "triggered", "Source IP traffic triggered security event.")

    # Security Event -> Host observation
    if event_entity is not None and src_host is not None:
        _link(event_entity, src_host, "observed_on", "Event telemetry was observed on host.")

    # Authentication / IP linkage
    if src_ip is not None and actor_user is not None:
        if ocsf_event.class_uid == 3002:
            _link(src_ip, actor_user, "authenticated_as", "Source IP authenticated as user.")
        else:
            _link(actor_user, src_ip, "associated_with", "User activity originated from source IP.")

    # Host/IP -> Destination Domain (DNS or network telemetry)
    if dst_domain is not None:
        origin = src_host or src_ip or actor_user
        _link(origin, dst_domain, "communicated_with", "Telemetry observed communication/query to domain.")

    # Cloud Resource access
    if cloud_resource is not None and actor_user is not None:
        _link(actor_user, cloud_resource, "accessed", "User accessed or assumed cloud resource.")

    # File execution or file system activity
    if file_entity is not None:
        executor = actor_user or src_host
        if ocsf_event.class_uid == 1007:
            _link(executor, file_entity, "executed", "Process launch executed file binary.")
        elif ocsf_event.class_uid == 1001:
            _link(executor, file_entity, "accessed", "File system activity accessed file.")
        else:
            _link(executor, file_entity, "associated_with", "File observed in event context.")

    return created_count
