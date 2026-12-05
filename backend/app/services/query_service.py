from collections import deque
import uuid
from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..core.errors import PayloadValidationError, ResourceNotFoundError
from ..models.entity import Entity, EntityIdentifier, EntityIdentityHistory
from ..models.event import SecurityEvent
from ..models.relationship import EntityRelationship
from ..models.workspace import Workspace
from ..schemas.event import EventSearchRequest


def _assert_workspace(db: Session, workspace_id: uuid.UUID) -> None:
    if db.get(Workspace, workspace_id) is None:
        raise ResourceNotFoundError("Workspace", str(workspace_id))


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def list_events(
    db: Session,
    workspace_id: uuid.UUID,
    severity_id: int | None = None,
    class_uid: int | None = None,
    source_system: str | None = None,
    limit: int = 25,
    offset: int = 0,
) -> tuple[list[SecurityEvent], int]:
    _assert_workspace(db, workspace_id)
    filters = [SecurityEvent.workspace_id == workspace_id]
    if severity_id is not None:
        filters.append(SecurityEvent.severity_id == severity_id)
    if class_uid is not None:
        filters.append(SecurityEvent.class_uid == class_uid)
    if source_system is not None:
        filters.append(SecurityEvent.source_system == source_system)

    total = db.execute(select(func.count(SecurityEvent.id)).where(*filters)).scalar_one()
    rows = (
        db.execute(
            select(SecurityEvent)
            .where(*filters)
            .order_by(SecurityEvent.event_time.desc(), SecurityEvent.ingested_at.desc())
            .limit(limit)
            .offset(offset)
        )
        .scalars()
        .all()
    )
    return list(rows), int(total)


def get_event(db: Session, workspace_id: uuid.UUID, event_id: uuid.UUID) -> SecurityEvent:
    _assert_workspace(db, workspace_id)
    row = db.execute(
        select(SecurityEvent).where(
            SecurityEvent.id == event_id,
            SecurityEvent.workspace_id == workspace_id,
        )
    ).scalar_one_or_none()
    if row is None:
        raise ResourceNotFoundError("SecurityEvent", str(event_id))
    return row


def search_events(db: Session, req: EventSearchRequest) -> tuple[list[SecurityEvent], int]:
    _assert_workspace(db, req.workspace_id)
    filters = [SecurityEvent.workspace_id == req.workspace_id]

    if req.severity_ids:
        filters.append(SecurityEvent.severity_id.in_(req.severity_ids))
    if req.class_uids:
        filters.append(SecurityEvent.class_uid.in_(req.class_uids))
    if req.category_uids:
        filters.append(SecurityEvent.category_uid.in_(req.category_uids))
    if req.source_system:
        filters.append(SecurityEvent.source_system == req.source_system)
    if req.start_time:
        filters.append(SecurityEvent.event_time >= req.start_time)
    if req.end_time:
        filters.append(SecurityEvent.event_time <= req.end_time)
    if req.query and req.query.strip():
        pattern = f"%{_escape_like(req.query.strip())}%"
        filters.append(
            or_(
                SecurityEvent.message.ilike(pattern, escape="\\"),
                SecurityEvent.source_system.ilike(pattern, escape="\\"),
                SecurityEvent.event_uid.ilike(pattern, escape="\\"),
                cast(SecurityEvent.actor, String).ilike(pattern, escape="\\"),
                cast(SecurityEvent.src_endpoint, String).ilike(pattern, escape="\\"),
                cast(SecurityEvent.dst_endpoint, String).ilike(pattern, escape="\\"),
                cast(SecurityEvent.observables, String).ilike(pattern, escape="\\"),
                cast(SecurityEvent.normalized_attributes, String).ilike(pattern, escape="\\"),
            )
        )

    total = db.execute(select(func.count(SecurityEvent.id)).where(*filters)).scalar_one()
    rows = (
        db.execute(
            select(SecurityEvent)
            .where(*filters)
            .order_by(SecurityEvent.event_time.desc(), SecurityEvent.ingested_at.desc())
            .limit(req.limit)
            .offset(req.offset)
        )
        .scalars()
        .all()
    )
    return list(rows), int(total)


def list_entities(
    db: Session,
    workspace_id: uuid.UUID,
    entity_type: str | None = None,
    q: str | None = None,
    limit: int = 25,
    offset: int = 0,
) -> tuple[list[Entity], int]:
    _assert_workspace(db, workspace_id)
    filters = [Entity.workspace_id == workspace_id]
    if entity_type:
        filters.append(Entity.entity_type == entity_type)
    if q and q.strip():
        pattern = f"%{_escape_like(q.strip())}%"
        filters.append(
            or_(
                Entity.display_name.ilike(pattern, escape="\\"),
                Entity.canonical_key.ilike(pattern, escape="\\"),
            )
        )

    total = db.execute(select(func.count(Entity.id)).where(*filters)).scalar_one()
    rows = (
        db.execute(
            select(Entity)
            .where(*filters)
            .order_by(Entity.last_seen_at.desc(), Entity.display_name.asc())
            .limit(limit)
            .offset(offset)
        )
        .scalars()
        .all()
    )
    return list(rows), int(total)


def get_entity_detail(
    db: Session,
    workspace_id: uuid.UUID,
    entity_id: uuid.UUID,
) -> tuple[Entity, list[EntityIdentifier], list[EntityIdentityHistory]]:
    _assert_workspace(db, workspace_id)
    entity = db.execute(
        select(Entity).where(Entity.id == entity_id, Entity.workspace_id == workspace_id)
    ).scalar_one_or_none()
    if entity is None:
        raise ResourceNotFoundError("Entity", str(entity_id))

    identifiers = (
        db.execute(
            select(EntityIdentifier)
            .where(
                EntityIdentifier.workspace_id == workspace_id,
                EntityIdentifier.entity_id == entity_id,
            )
            .order_by(EntityIdentifier.is_primary.desc(), EntityIdentifier.first_seen_at.asc())
        )
        .scalars()
        .all()
    )
    history = (
        db.execute(
            select(EntityIdentityHistory)
            .where(
                EntityIdentityHistory.workspace_id == workspace_id,
                EntityIdentityHistory.entity_id == entity_id,
            )
            .order_by(EntityIdentityHistory.recorded_at.desc())
        )
        .scalars()
        .all()
    )
    return entity, list(identifiers), list(history)


def get_entity_relationships(
    db: Session,
    workspace_id: uuid.UUID,
    entity_id: uuid.UUID,
    assertion_type: str | None = None,
    relationship_type: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[EntityRelationship], int]:
    _assert_workspace(db, workspace_id)
    entity = db.execute(
        select(Entity).where(Entity.id == entity_id, Entity.workspace_id == workspace_id)
    ).scalar_one_or_none()
    if entity is None:
        raise ResourceNotFoundError("Entity", str(entity_id))

    filters = [
        EntityRelationship.workspace_id == workspace_id,
        or_(
            EntityRelationship.source_entity_id == entity_id,
            EntityRelationship.target_entity_id == entity_id,
        ),
    ]
    if assertion_type:
        filters.append(EntityRelationship.assertion_type == assertion_type)
    if relationship_type:
        filters.append(EntityRelationship.relationship_type == relationship_type)

    total = db.execute(select(func.count(EntityRelationship.id)).where(*filters)).scalar_one()
    rows = (
        db.execute(
            select(EntityRelationship)
            .options(selectinload(EntityRelationship.evidence_items))
            .where(*filters)
            .order_by(EntityRelationship.last_observed_at.desc())
            .limit(limit)
            .offset(offset)
        )
        .scalars()
        .all()
    )
    return list(rows), int(total)


def list_relationships(
    db: Session,
    workspace_id: uuid.UUID,
    relationship_type: str | None = None,
    assertion_type: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[EntityRelationship], int]:
    _assert_workspace(db, workspace_id)
    filters = [EntityRelationship.workspace_id == workspace_id]
    if relationship_type:
        filters.append(EntityRelationship.relationship_type == relationship_type)
    if assertion_type:
        filters.append(EntityRelationship.assertion_type == assertion_type)

    total = db.execute(select(func.count(EntityRelationship.id)).where(*filters)).scalar_one()
    rows = (
        db.execute(
            select(EntityRelationship)
            .options(selectinload(EntityRelationship.evidence_items))
            .where(*filters)
            .order_by(EntityRelationship.last_observed_at.desc())
            .limit(limit)
            .offset(offset)
        )
        .scalars()
        .all()
    )
    return list(rows), int(total)


def explore_relationships(
    db: Session,
    workspace_id: uuid.UUID,
    root_entity_id: uuid.UUID,
    depth: int = 2,
    assertion_type: str | None = None,
) -> tuple[list[Entity], list[EntityRelationship]]:
    _assert_workspace(db, workspace_id)
    if depth < 1 or depth > 3:
        raise PayloadValidationError(
            "Exploration depth must be between 1 and 3.",
            details=[{"field": "depth", "reason": "Allowed range is 1..3"}],
        )

    root = db.execute(
        select(Entity).where(Entity.id == root_entity_id, Entity.workspace_id == workspace_id)
    ).scalar_one_or_none()
    if root is None:
        raise ResourceNotFoundError("Entity", str(root_entity_id))

    visited_entities: dict[uuid.UUID, Entity] = {root.id: root}
    collected_edges: dict[uuid.UUID, EntityRelationship] = {}
    frontier: deque[tuple[uuid.UUID, int]] = deque([(root.id, 0)])

    while frontier:
        batch_ids: list[uuid.UUID] = []
        current_depth = frontier[0][1]
        if current_depth >= depth:
            break

        while frontier and frontier[0][1] == current_depth:
            nid, _ = frontier.popleft()
            batch_ids.append(nid)

        if not batch_ids:
            continue

        edge_filters = [
            EntityRelationship.workspace_id == workspace_id,
            or_(
                EntityRelationship.source_entity_id.in_(batch_ids),
                EntityRelationship.target_entity_id.in_(batch_ids),
            ),
        ]
        if assertion_type:
            edge_filters.append(EntityRelationship.assertion_type == assertion_type)

        edges = (
            db.execute(
                select(EntityRelationship)
                .options(selectinload(EntityRelationship.evidence_items))
                .where(*edge_filters)
            )
            .scalars()
            .all()
        )

        next_node_ids: set[uuid.UUID] = set()
        for edge in edges:
            collected_edges[edge.id] = edge
            if edge.source_entity_id not in visited_entities:
                next_node_ids.add(edge.source_entity_id)
            if edge.target_entity_id not in visited_entities:
                next_node_ids.add(edge.target_entity_id)

        if next_node_ids:
            new_entities = (
                db.execute(
                    select(Entity).where(
                        Entity.workspace_id == workspace_id,
                        Entity.id.in_(list(next_node_ids)),
                    )
                )
                .scalars()
                .all()
            )
            for ent in new_entities:
                visited_entities[ent.id] = ent
                frontier.append((ent.id, current_depth + 1))

    return list(visited_entities.values()), list(collected_edges.values())
