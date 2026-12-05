from datetime import datetime
from typing import Any
import uuid
from pydantic import BaseModel, ConfigDict, Field

from .common import PaginationMeta


class EventIngestRequest(BaseModel):
    workspace_id: uuid.UUID
    source_system: str = Field(min_length=1, max_length=120)
    source_category: str | None = Field(default=None, max_length=64)
    data_source_id: uuid.UUID | None = None
    raw_event: dict[str, Any]


class EventSearchRequest(BaseModel):
    workspace_id: uuid.UUID
    query: str | None = Field(default=None, max_length=256)
    severity_ids: list[int] | None = None
    class_uids: list[int] | None = None
    category_uids: list[int] | None = None
    source_system: str | None = Field(default=None, max_length=120)
    start_time: datetime | None = None
    end_time: datetime | None = None
    limit: int = Field(default=25, ge=1, le=200)
    offset: int = Field(default=0, ge=0)


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: uuid.UUID
    workspace_id: uuid.UUID
    data_source_id: uuid.UUID | None
    schema_version_id: uuid.UUID
    event_uid: str
    category_uid: int
    class_uid: int
    activity_id: int
    type_uid: int
    severity_id: int
    status_id: int
    event_time: datetime
    ingested_at: datetime
    source_system: str
    message: str
    metadata: dict[str, Any] = Field(validation_alias="metadata_json")
    actor: dict[str, Any]
    src_endpoint: dict[str, Any]
    dst_endpoint: dict[str, Any]
    cloud: dict[str, Any]
    api: dict[str, Any]
    file: dict[str, Any] = Field(validation_alias="file_obj")
    observables: list[dict[str, Any]]
    normalized_attributes: dict[str, Any]
    unmapped: dict[str, Any]
    raw_data: dict[str, Any]
    processing_metadata: dict[str, Any]


class EventListResponse(BaseModel):
    items: list[EventResponse]
    pagination: PaginationMeta


class EventIngestResponse(BaseModel):
    event: EventResponse
    resolved_entity_ids: list[uuid.UUID]
    created_relationship_count: int
