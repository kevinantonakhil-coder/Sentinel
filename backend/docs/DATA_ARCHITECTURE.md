# SENTINEL Data Architecture (`DATA_ARCHITECTURE.md`)

## 1. Architectural Overview

SENTINEL's backend foundation connects three primary data planes inside a single modular FastAPI + PostgreSQL codebase:

1. **Event Normalization Plane (OCSF v1.3):** Validates incoming raw security records, maps known fields into OCSF classes (`3002`, `4001`, `4003`, `1001`, `1007`, `6003`), preserves unrecognized keys in `unmapped`, stores `raw_data` immutably, and extracts `observables`.
2. **Entity Resolution Plane (Option A):** Resolves actors, hosts, IPs, domains, files, cloud resources, applications, events, indicators, and investigations into canonical workspace-scoped `entities` using type-aware and namespace-aware identifiers in `entity_identifiers`, logging every resolution decision in `entity_identity_history`.
3. **Relationship & Evidence Graph Plane:** Materializes confirmed edges between resolved entities in `entity_relationships` and enforces evidence traceability via `relationship_evidence` back to the originating `security_events`.

---

## 2. Database Choice: Why PostgreSQL Alone (No Separate Graph DB)

For the foundational architecture, **PostgreSQL 16+** serves both relational/event storage and relationship exploration:
- **Referential Integrity & Tenant Isolation:** Foreign keys, composite unique constraints, and workspace checks enforce strict isolation between organizations at the database layer.
- **Semi-Structured OCSF Support:** PostgreSQL `JSONB` with GIN indexes supports flexible `actor`, `src_endpoint`, `dst_endpoint`, `observables`, and `unmapped` queries alongside indexed relational columns (`category_uid`, `class_uid`, `severity_id`, `event_time`).
- **Graph Exploration:** B-tree adjacency indexes on `(workspace_id, source_entity_id)` and `(workspace_id, target_entity_id)` plus recursive CTEs handle 1-to-3 hop neighborhood exploration cleanly without introducing operational cost or dual-write consistency bugs from Neo4j/JanusGraph.
- **Evolution Path:** If future multi-million-node graph analytics require a dedicated engine, `entities` and `entity_relationships` already form a clean export boundary.

---

## 3. End-to-End Ingestion Pipeline Flow

```
Incoming Raw Event (POST /api/v1/events/ingest)
  │
  ▼
1. Defensive Validation (workspace exists, data source active, size & timestamp checks)
  │
  ▼
2. OCSF Normalizer (class_uid + activity_id -> type_uid, observables, unmapped, raw_data preserved)
  │
  ▼
3. Persist Immutable SecurityEvent (PostgreSQL security_events)
  │
  ▼
4. EntityResolver (type + namespace lookup via entity_identifiers -> entity_identity_history)
  │
  ▼
5. Relationship Builder (confirmed edges + mandatory relationship_evidence pointing to event.id)
```

---

## 4. Security & Zero-Cost Design Decisions

- **Strict AED 0 Stack:** Python 3.11+, FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2, PostgreSQL, Pytest—100% open source, zero AI API calls.
- **Untrusted Input Posture:** Raw log strings are never evaluated dynamically or interpolated into SQL; all queries use SQLAlchemy parameterized bindings, and error responses redact raw secrets/tokens.
- **Frontend Compatibility:** Existing `/src` frontend prototype remains untouched; REST responses expose clean pagination, filtering, and consistent error envelopes ready for future client wiring.
