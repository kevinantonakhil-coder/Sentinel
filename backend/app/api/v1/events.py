import uuid
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from ...db.session import get_db
from ...schemas.common import PaginationMeta
from ...schemas.event import (
    EventIngestRequest,
    EventIngestResponse,
    EventListResponse,
    EventResponse,
    EventSearchRequest,
)
from ...services import ingestion_service, query_service

router = APIRouter(prefix="/events", tags=["events"])


@router.post(
    "/ingest",
    response_model=EventIngestResponse,
    status_code=status.HTTP_201_CREATED,
)
def ingest_security_event(
    payload: EventIngestRequest,
    db: Session = Depends(get_db),
) -> EventIngestResponse:
    event, resolved_entities, created_relationship_count = ingestion_service.ingest_event(
        db=db, payload=payload
    )
    return EventIngestResponse(
        event=EventResponse.model_validate(event),
        resolved_entity_ids=[ent.id for ent in resolved_entities],
        created_relationship_count=created_relationship_count,
    )


@router.post("/search", response_model=EventListResponse)
def search_security_events(
    payload: EventSearchRequest,
    db: Session = Depends(get_db),
) -> EventListResponse:
    items, total = query_service.search_events(db=db, req=payload)
    return EventListResponse(
        items=[EventResponse.model_validate(item) for item in items],
        pagination=PaginationMeta(total=total, limit=payload.limit, offset=payload.offset),
    )


@router.get("", response_model=EventListResponse)
def list_security_events(
    workspace_id: uuid.UUID,
    severity_id: int | None = Query(default=None, ge=0, le=99),
    class_uid: int | None = Query(default=None, ge=0),
    source_system: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=25, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> EventListResponse:
    items, total = query_service.list_events(
        db=db,
        workspace_id=workspace_id,
        severity_id=severity_id,
        class_uid=class_uid,
        source_system=source_system,
        limit=limit,
        offset=offset,
    )
    return EventListResponse(
        items=[EventResponse.model_validate(item) for item in items],
        pagination=PaginationMeta(total=total, limit=limit, offset=offset),
    )


@router.get("/{event_id}", response_model=EventResponse)
def get_security_event(
    event_id: uuid.UUID,
    workspace_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> EventResponse:
    event = query_service.get_event(db=db, workspace_id=workspace_id, event_id=event_id)
    return EventResponse.model_validate(event)
