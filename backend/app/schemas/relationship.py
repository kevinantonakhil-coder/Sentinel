from datetime import datetime
from typing import Any, Literal
import uuid
from pydantic import BaseModel, ConfigDict, Field

from .common import PaginationMeta
from .entity import EntityResponse

RelationshipTypeLiteral = Literal[
    "authenticated_as",
    "accessed",
    "executed",
    "communicated_with",
    "triggered",
    "associated_with",
    "belongs_to",
    "observed_on",
    "investigated_in",
]

AssertionTypeLiteral = Literal["confirmed", "inferred"]


class RelationshipEvidenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    event_id: uuid.UUID | None
    evidence_type: str
    evidence_ref: str
    notes: str
    created_at: datetime


class RelationshipResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: uuid.UUID
    workspace_id: uuid.UUID
    source_entity_id: uuid.UUID
    target_entity_id: uuid.UUID
    relationship_type: RelationshipTypeLiteral
    assertion_type: AssertionTypeLiteral
    confidence: float
    first_observed_at: datetime
    last_observed_at: datetime
    provenance: str
    metadata: dict[str, Any] = Field(validation_alias="metadata_json")
    evidence_items: list[RelationshipEvidenceResponse] = Field(default_factory=list)


class RelationshipListResponse(BaseModel):
    items: list[RelationshipResponse]
    pagination: PaginationMeta


class RelationshipExploreResponse(BaseModel):
    root_entity_id: uuid.UUID
    depth: int
    nodes: list[EntityResponse]
    edges: list[RelationshipResponse]
