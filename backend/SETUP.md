# SENTINEL Backend Local Setup & Execution (`SETUP.md`)

All components are 100% open-source and zero-cost (AED 0 budget).

## Prerequisites

- Python `3.11+` (recommended `3.11` or `3.12`)
- PostgreSQL `15+` or Docker / Docker Compose

---

## 1. Option A: Local Python Virtual Environment + PostgreSQL

### A. Create Virtual Environment & Install Dependencies

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

### B. Start PostgreSQL & Configure Environment

Create a local database named `sentinel` and configure environment variables:

```bash
export DATABASE_URL="postgresql+psycopg://sentinel:sentinel_dev_password@localhost:5432/sentinel"
export CORS_ORIGINS="http://localhost:3000"
```

*(Or create `backend/.env` based on `backend/.env.example`; never commit real credentials.)*

### C. Run Alembic Database Migrations

```bash
cd backend
alembic upgrade head
```

This creates all 9 normalized tables (`workspaces`, `schema_versions`, `data_sources`, `security_events`, `entities`, `entity_identifiers`, `entity_identity_history`, `entity_relationships`, `relationship_evidence`), PostgreSQL GIN indexes, CHECK constraints, and seeds the active `OCSF 1.3.0` schema version row.

### D. Start the FastAPI Server

```bash
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Health check: `http://localhost:8000/api/v1/health`
- OpenAPI / Swagger docs: `http://localhost:8000/docs`

---

## 2. Option B: Docker Compose

```bash
cd backend
docker compose up --build
```

Docker Compose automatically waits for PostgreSQL health, applies `alembic upgrade head`, and starts `uvicorn` on port `8000`.

---

## 3. Running Automated Tests (`pytest`)

By default, the test suite runs quickly against an isolated in-memory SQLite database with `PRAGMA foreign_keys=ON` enforcing relational constraints:

```bash
cd backend
pytest -v
```

To execute the exact same suite against a live PostgreSQL database (recommended in CI before release):

```bash
cd backend
TEST_DATABASE_URL="postgresql+psycopg://sentinel:sentinel_dev_password@localhost:5432/sentinel_test" pytest -v
```

---

## 4. Quick Smoke Test (Synthetic Data)

Seed a sample workspace via `psql` or SQLAlchemy, then ingest a synthetic CloudTrail event:

```bash
curl -X POST http://localhost:8000/api/v1/events/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "workspace_id": "11111111-1111-1111-1111-111111111111",
    "source_system": "aws-cloudtrail",
    "source_category": "Cloud IAM",
    "raw_event": {
      "eventID": "ct-demo-001",
      "eventTime": "2026-12-04T19:42:18Z",
      "eventName": "AssumeRole",
      "sourceIPAddress": "185.220.101.44",
      "severity": "high",
      "userIdentity": {
        "arn": "arn:aws:sts::9042188201:assumed-role/Platform/m.kovalenko",
        "email": "m.kovalenko@corp.internal"
      },
      "requestParameters": {
        "roleArn": "arn:aws:iam::9042188201:role/ProdBreakGlassAdmin"
      },
      "customVendorField": "preserved-in-unmapped"
    }
  }'
```
