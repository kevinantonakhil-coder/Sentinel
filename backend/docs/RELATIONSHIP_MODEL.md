# SENTINEL Entity Relationship Model (`RELATIONSHIP_MODEL.md`)

## 1. Core Principles

1. **No Unsupported Relationships:** Every relationship stored in `entity_relationships` MUST be backed by at least one row in `relationship_evidence`.
2. **Confirmed vs. Inferred Distinction:** SENTINEL explicitly separates directly observed telemetry links (`confirmed`) from analytical/correlation hypotheses (`inferred`).
3. **Workspace Isolation:** Both `source_entity_id` and `target_entity_id` must belong to the same `workspace_id`.

---

## 2. Supported Relationship Types

| Relationship Type | Typical Source → Target | Meaning |
|---|---|---|
| `authenticated_as` | `ip` / `host` → `user` | Source endpoint authenticated as identity |
| `accessed` | `user` / `application` → `cloud_resource` / `file` | Identity accessed or read target resource |
| `executed` | `user` / `host` → `file` / `application` | Process or binary execution observed |
| `communicated_with` | `host` / `ip` → `ip` / `domain` | Network or DNS traffic between endpoints |
| `triggered` | `user` / `host` → `security_event` | Entity initiated or generated an event |
| `associated_with` | `security_event` / `ip` / `domain` → `threat_indicator` | Observable matched a threat indicator |
| `belongs_to` | `user` / `host` / `cloud_resource` → `application` / `user` | Ownership or membership |
| `observed_on` | `security_event` / `file` / `user` → `host` | Activity or artifact observed on host |
| `investigated_in` | `security_event` / `entity` → `investigation` | Linked to an analyst investigation case |

---

## 3. Relationship Attributes

Each record in `entity_relationships` tracks:
- `id`: UUID primary key.
- `workspace_id`: Tenant boundary FK.
- `source_entity_id`, `target_entity_id`: FKs to `entities.id` (`CHECK source_entity_id <> target_entity_id`).
- `relationship_type`: Controlled enum string from Section 2.
- `assertion_type`: `confirmed` (directly observed in normalized event telemetry) or `inferred` (derived by correlation rules or analyst judgment).
- `confidence`: Numeric certainty `0.00–1.00` (defaults to `1.00` for direct deterministic event observations, `< 1.00` for inferred links).
- `first_observed_at` / `last_observed_at`: Updated monotonically as new supporting evidence arrives.
- `provenance`: Origin pipeline/actor (e.g., `ocsf_ingestion_v1`, `correlation_engine`, `analyst:<id>`).
- `metadata`: `JSONB` for edge-level context (e.g., protocol, port, role session name, observation count).

Uniqueness constraint: `UNIQUE (workspace_id, source_entity_id, target_entity_id, relationship_type, assertion_type)` allows repeated observations to increment `last_observed_at` and attach new `relationship_evidence` rows rather than duplicating identical edges.

---

## 4. Evidence Traceability (`relationship_evidence`)

Every relationship edge links to one or more concrete evidence rows:
- `id`: UUID primary key.
- `workspace_id`: Tenant FK.
- `relationship_id`: FK to `entity_relationships.id` (`ON DELETE CASCADE`).
- `event_id`: Optional FK to `security_events.id` (set when derived from a normalized event).
- `evidence_type`: `security_event` | `threat_indicator` | `analyst_assertion` | `correlation_rule`.
- `evidence_ref`: Canonical string reference (e.g., event UUID, IOC ID, rule ID).
- `notes`: Brief explanation of how this evidence establishes the edge.
- `created_at`: UTC timestamp when evidence was linked.
