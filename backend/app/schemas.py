from datetime import datetime
from typing import Any
from pydantic import BaseModel


class EventCreate(BaseModel):
    id: str
    timestamp: datetime
    workspace_id: str
    severity: str
    category: str
    source: str
    action: str
    summary: str
    actor: dict[str, Any]
    target: dict[str, Any]
    outcome: str = "observed"
    normalized_fields: dict[str, Any] = {}
    raw_payload: dict[str, Any] = {}


class RuleCreate(BaseModel):
    id: str
    name: str
    description: str
    severity: str
    status: str = "testing"
    category: str
    mitre_technique: str
    author: str
    query_logic: str
    conditions: list[dict[str, Any]] = []
    threshold: str = "1 match"
    window_minutes: int = 10


class InvestigationCreate(BaseModel):
    id: str
    case_number: str
    title: str
    summary: str
    status: str = "open"
    priority: str = "p2"
    severity: str = "medium"
    assignee: str
    workspace_id: str


class IndicatorCreate(BaseModel):
    id: str
    value: str
    type: str
    severity: str
    confidence: str
    threat_actor: str = "Unknown"
    campaign: str = "Unattributed"
    source_feed: str = "Internal"
    tlp: str = "TLP:AMBER"
    tags: list[str] = []
    description: str = ""
