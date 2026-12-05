import uuid
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ...db.session import get_db
from ...schemas.common import PaginationMeta
from ...schemas.entity import (
    EntityDetailResponse,
    EntityIdentifierResponse,
    EntityIdentityHistoryResponse,
    EntityListResponse,
    EntityResponse,
    EntityTypeLiteral,
)
from ...schemas.relationship import (
    AssertionTypeLiteral,
    RelationshipListResponse,
    RelationshipResponse,
    RelationshipTypeLiteral,
)
from ...services import query_service

router = APIRouter(prefix="/entities", tags=["entities"])


@router.get("", response_model=EntityListResponse)
def list_entities(
    workspace_id: uuid.UUID,
    entity_type: EntityTypeLiteral | None = None,
    q: str | None = Query(default=None, max_length=256),
    limit: int = Query(default=25, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> EntityListResponse:
    items, total = query_service.list_entities(
        db=db,
        workspace_id=workspace_id,
        entity_type=entity_type,
        q=q,
        limit=limit,
        offset=offset,
    )
    return EntityListResponse(
        items=[EntityResponse.model_validate(item) for item in items],
        pagination=PaginationMeta(total=total, limit=limit, offset=offset),
    )


@router.get("/{entity_id}", response_model=EntityDetailResponse)
def get_entity_detail(
    entity_id: uuid.UUID,
    workspace_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> EntityDetailResponse:
    entity, identifiers, history = query_service.get_entity_detail(
        db=db, workspace_id=workspace_id, entity_id=entity_id
    )
    return EntityDetailResponse(
        entity=EntityResponse.model_validate(entity),
        identifiers=[EntityIdentifierResponse.model_validate(i) for i in identifiers],
        identity_history=[EntityIdentityHistoryResponse.model_validate(h) for h in history],
    )


@router.get("/{entity_id}/relationships", response_model=RelationshipListResponse)
def get_entity_relationships(
    entity_id: uuid.UUID,
    workspace_id: uuid.UUID,
    assertion_type: AssertionTypeLiteral | None = None,
    relationship_type: RelationshipTypeLiteral | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> RelationshipListResponse:
    items, total = query_service.get_entity_relationships(
        db=db,
        workspace_id=workspace_id,
        entity_id=entity_id,
        assertion_type=assertion_type,
        relationship_type=relationship_type,
        limit=limit,
        offset=offset,
    )
    return RelationshipListResponse(
        items=[RelationshipResponse.model_validate(item) for item in items],
        pagination=PaginationMeta(total=total, limit=limit, offset=offset),
    )
