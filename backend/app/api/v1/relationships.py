import uuid
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ...db.session import get_db
from ...schemas.common import PaginationMeta
from ...schemas.entity import EntityResponse
from ...schemas.relationship import (
    AssertionTypeLiteral,
    RelationshipExploreResponse,
    RelationshipListResponse,
    RelationshipResponse,
    RelationshipTypeLiteral,
)
from ...services import query_service

router = APIRouter(prefix="/relationships", tags=["relationships"])


@router.get("", response_model=RelationshipListResponse)
def list_relationships(
    workspace_id: uuid.UUID,
    relationship_type: RelationshipTypeLiteral | None = None,
    assertion_type: AssertionTypeLiteral | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> RelationshipListResponse:
    items, total = query_service.list_relationships(
        db=db,
        workspace_id=workspace_id,
        relationship_type=relationship_type,
        assertion_type=assertion_type,
        limit=limit,
        offset=offset,
    )
    return RelationshipListResponse(
        items=[RelationshipResponse.model_validate(item) for item in items],
        pagination=PaginationMeta(total=total, limit=limit, offset=offset),
    )


@router.get("/explore", response_model=RelationshipExploreResponse)
def explore_relationships(
    workspace_id: uuid.UUID,
    root_entity_id: uuid.UUID,
    depth: int = Query(default=2, ge=1, le=3),
    assertion_type: AssertionTypeLiteral | None = None,
    db: Session = Depends(get_db),
) -> RelationshipExploreResponse:
    nodes, edges = query_service.explore_relationships(
        db=db,
        workspace_id=workspace_id,
        root_entity_id=root_entity_id,
        depth=depth,
        assertion_type=assertion_type,
    )
    return RelationshipExploreResponse(
        root_entity_id=root_entity_id,
        depth=depth,
        nodes=[EntityResponse.model_validate(node) for node in nodes],
        edges=[RelationshipResponse.model_validate(edge) for edge in edges],
    )
