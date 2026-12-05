from datetime import datetime
from typing import Any, Literal
import uuid
from pydantic import BaseModel, ConfigDict, Field

from .common import PaginationMeta

EntityTypeLiteral = Literal[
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
]


class EntityIdentifierResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    entity_type: EntityTypeLiteral
    namespace: str
    identifier_type: str
    identifier_value: str
    source_system: str
    is_primary: bool
    confidence: float
    first_seen_at: datetime
    last_seen_at: datetime


class EntityIdentityHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    decision: str
    namespace: str
    matched_identifier_type: str
    matched_identifier_value: str
    source_system: str
    supporting_event_id: uuid.UUID | None
    superseded_entity_id: uuid.UUID | None
    reason: str
    recorded_at: datetime


class EntityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    workspace_id: uuid.UUID
    entity_type: EntityTypeLiteral
    canonical_key: str
    display_name: str
    attributes: dict[str, Any]
    provenance: dict[str, Any]
    first_seen_at: datetime
    last_seen_at: datetime


class EntityDetailResponse(BaseModel):
    entity: EntityResponse
    identifiers: list[EntityIdentifierResponse]
    identity_history: list[EntityIdentityHistoryResponse]


class EntityListResponse(BaseModel):
    items: list[EntityResponse]
    pagination: PaginationMeta
