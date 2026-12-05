# SENTINEL Backend — Data Foundation

Python, FastAPI, PostgreSQL, SQLAlchemy, Alembic, and Pydantic backend implementing SENTINEL's foundational security data architecture:

- **Unified Event Model** (`OCSF v1.3` aligned normalization with lossless `raw_data` & `unmapped` retention)
- **Canonical Entity Model** (10 entity types with workspace-scoped Option A `entity_identifiers` registry and `entity_identity_history` audit trail)
- **Entity Relationship Model** (`confirmed` vs `inferred` directed edges with mandatory `relationship_evidence` provenance)

## Documentation

- [Event Model](docs/EVENT_MODEL.md)
- [Entity Model](docs/ENTITY_MODEL.md)
- [Relationship Model](docs/RELATIONSHIP_MODEL.md)
- [Data Architecture](docs/DATA_ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Specification](docs/API_SPECIFICATION.md)
- [Local Setup & Execution Guide](SETUP.md)
