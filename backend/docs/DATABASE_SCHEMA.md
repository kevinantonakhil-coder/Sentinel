# SENTINEL PostgreSQL Database Schema (`DATABASE_SCHEMA.md`)

## 1. Tables Overview

| Table | Purpose | Primary Key |
|---|---|---|
| `workspaces` | Organization/tenant isolation boundary | `id` (UUID) |
| `schema_versions` | Tracks supported OCSF normalization versions | `id` (UUID) |
| `data_sources` | Registered telemetry collectors per workspace | `id` (UUID) |
| `security_events` | Immutable OCSF-normalized events + raw payload | `id` (UUID) |
| `entities` | Canonical security entities (10 types) | `id` (UUID) |
| `entity_identifiers` | Source-specific unambiguous & scoped identifiers | `id` (UUID) |
| `entity_identity_history` | Provenance & ambiguity/merge decision audit log | `id` (UUID) |
| `entity_relationships` | Directed confirmed/inferred edges between entities | `id` (UUID) |
| `relationship_evidence` | Mandatory evidence trace linking edges to events/IOCs | `id` (UUID) |

---

## 2. Key Columns, Constraints & Indexes

### `workspaces`
- `id` (UUID PK), `slug` (VARCHAR(64) UNIQUE), `name` (VARCHAR(120)), `region` (VARCHAR(64)), `retention_days` (INT, `CHECK retention_days > 0`), `created_at` (TIMESTAMPTZ).

### `schema_versions`
- `id` (UUID PK), `standard` (VARCHAR(32), e.g., `OCSF`), `version` (VARCHAR(32), `UNIQUE (standard, version)`), `description` (TEXT), `is_active` (BOOLEAN), `created_at` (TIMESTAMPTZ).

### `data_sources`
- `id` (UUID PK), `workspace_id` (FK -> `workspaces.id` ON DELETE CASCADE), `name` (VARCHAR(120)), `vendor` (VARCHAR(80)), `source_type` (VARCHAR(64)), `status` (VARCHAR(24)), `created_at` (TIMESTAMPTZ).
- Unique constraint: `UNIQUE (workspace_id, name)`.

### `security_events`
- `id` (UUID PK), `workspace_id` (FK -> `workspaces.id`), `data_source_id` (FK -> `data_sources.id`, nullable), `schema_version_id` (FK -> `schema_versions.id`).
- `event_uid` (VARCHAR(128)), `category_uid` (INT), `class_uid` (INT), `activity_id` (INT), `type_uid` (INT), `severity_id` (INT, `CHECK severity_id IN (0,1,2,3,4,5,6,99)`), `status_id` (INT).
- `event_time` (TIMESTAMPTZ), `ingested_at` (TIMESTAMPTZ), `message` (TEXT).
- `metadata_json` (`JSONB`), `actor` (`JSONB`), `src_endpoint` (`JSONB`), `dst_endpoint` (`JSONB`), `cloud` (`JSONB`), `api` (`JSONB`), `file_obj` (`JSONB`), `observables` (`JSONB`), `normalized_attributes` (`JSONB`), `unmapped` (`JSONB`), `raw_data` (`JSONB`), `processing_metadata` (`JSONB`).
- Indexes:
  - `(workspace_id, event_time DESC)`
  - `(workspace_id, class_uid, severity_id)`
  - `(workspace_id, event_uid)` unique index for ingestion idempotency
  - PostgreSQL GIN indexes on `observables` and `unmapped` (`postgresql_using="gin"`).

### `entities`
- `id` (UUID PK), `workspace_id` (FK -> `workspaces.id`), `entity_type` (VARCHAR(32)), `canonical_key` (VARCHAR(512)), `display_name` (VARCHAR(256)), `attributes` (`JSONB`), `provenance` (`JSONB`), `first_seen_at` (TIMESTAMPTZ), `last_seen_at` (TIMESTAMPTZ).
- Constraints: `UNIQUE (workspace_id, entity_type, canonical_key)`.
- Indexes: `(workspace_id, entity_type, display_name)`.

### `entity_identifiers`
- `id` (UUID PK), `workspace_id` (FK -> `workspaces.id`), `entity_id` (FK -> `entities.id` ON DELETE CASCADE), `entity_type` (VARCHAR(32)), `namespace` (VARCHAR(128)), `identifier_type` (VARCHAR(64)), `identifier_value` (VARCHAR(512)), `source_system` (VARCHAR(120)), `is_primary` (BOOLEAN), `confidence` (NUMERIC(3,2)), `first_seen_at` (TIMESTAMPTZ), `last_seen_at` (TIMESTAMPTZ).
- Constraint: `UNIQUE (workspace_id, entity_type, namespace, identifier_type, identifier_value)`.

### `entity_identity_history`
- `id` (UUID PK), `workspace_id` (FK -> `workspaces.id`), `entity_id` (FK -> `entities.id` ON DELETE CASCADE), `superseded_entity_id` (UUID, nullable), `decision` (VARCHAR(40)), `namespace` (VARCHAR(128)), `matched_identifier_type` (VARCHAR(64)), `matched_identifier_value` (VARCHAR(512)), `source_system` (VARCHAR(120)), `supporting_event_id` (FK -> `security_events.id`, nullable), `reason` (TEXT), `recorded_at` (TIMESTAMPTZ).

### `entity_relationships`
- `id` (UUID PK), `workspace_id` (FK -> `workspaces.id`), `source_entity_id` (FK -> `entities.id` ON DELETE CASCADE), `target_entity_id` (FK -> `entities.id` ON DELETE CASCADE), `relationship_type` (VARCHAR(48)), `assertion_type` (VARCHAR(16), `CHECK assertion_type IN ('confirmed','inferred')`), `confidence` (NUMERIC(3,2), `CHECK confidence >= 0 AND confidence <= 1`), `first_observed_at` (TIMESTAMPTZ), `last_observed_at` (TIMESTAMPTZ), `provenance` (VARCHAR(120)), `metadata` (`JSONB`).
- Constraints:
  - `CHECK (source_entity_id <> target_entity_id)`
  - `UNIQUE (workspace_id, source_entity_id, target_entity_id, relationship_type, assertion_type)`.
- Indexes: `(workspace_id, source_entity_id)`, `(workspace_id, target_entity_id)`.

### `relationship_evidence`
- `id` (UUID PK), `workspace_id` (FK -> `workspaces.id`), `relationship_id` (FK -> `entity_relationships.id` ON DELETE CASCADE), `event_id` (FK -> `security_events.id` ON DELETE SET NULL, nullable), `evidence_type` (VARCHAR(32)), `evidence_ref` (VARCHAR(256)), `notes` (TEXT), `created_at` (TIMESTAMPTZ).
- Unique constraint: `UNIQUE (relationship_id, evidence_type, evidence_ref)`.
