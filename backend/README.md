# SENTINEL Backend Scaffold

FastAPI + PostgreSQL + Redis backend skeleton aligned with the TypeScript models in `src/types/sentinel.ts`.

## Local Stack

```bash
docker compose up --build
```

API will be available at `http://localhost:8000/docs` (Swagger UI) and `http://localhost:8000/api/v1/health`.

## Modules Included

- `app/main.py`: FastAPI application, CORS configuration, and `/api/v1` REST routers.
- `app/models.py`: SQLAlchemy PostgreSQL tables (`workspaces`, `security_events`, `detection_rules`, `investigations`, `evidence_items`, `threat_indicators`, `audit_entries`).
- `app/schemas.py`: Pydantic request/response models matching frontend contracts.
- `app/worker.py`: Redis queue consumer for asynchronous log normalization, IOC matching, and correlation jobs.
