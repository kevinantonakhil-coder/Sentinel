# SENTINEL Backend Local Setup & Verification (`SETUP.md`)

All backend dependencies are 100% open-source and zero-cost (AED 0 budget).

> **Working Directory:** Unless noted otherwise, run all commands below from inside the `backend/` directory (`cd backend`).

## Prerequisites

- Python `3.11+` (recommended `3.11` or `3.12`)
- Either **Docker / Docker Compose**, or a local **PostgreSQL `15+`** installation

---

## Option A: Local Python Virtual Environment + PostgreSQL

### 1. Create Virtual Environment & Install Dependencies

**Linux / macOS (bash/zsh):**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -r requirements.txt
```

### 2. Create PostgreSQL Role & Databases (`sentinel` and `sentinel_test`)

If using a local PostgreSQL instance (skip to Option B if using Docker Compose):

```sql
-- Connect as postgres superuser: psql -U postgres
CREATE ROLE sentinel WITH LOGIN PASSWORD 'sentinel_dev_password';
CREATE DATABASE sentinel OWNER sentinel;
CREATE DATABASE sentinel_test OWNER sentinel;
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` (or export variables in your shell):

**Linux / macOS:**
```bash
cp .env.example .env
```

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

*(Never commit `.env` with production credentials; `.gitignore` excludes `.env*` files.)*

### 4. Apply & Verify Alembic Database Migrations

```bash
alembic upgrade head
alembic current
```

This creates all 9 normalized tables (`workspaces`, `schema_versions`, `data_sources`, `security_events`, `entities`, `entity_identifiers`, `entity_identity_history`, `entity_relationships`, `relationship_evidence`), PostgreSQL GIN indexes, CHECK constraints, and seeds the active `OCSF 1.3.0` schema version row.

### 5. Start the FastAPI Server

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Health check: `http://localhost:8000/api/v1/health`
- OpenAPI / Swagger docs: `http://localhost:8000/docs`

---

## Option B: Docker Compose (PostgreSQL + FastAPI)

### 1. Start Services & Run Migrations Automatically

```bash
docker compose up --build
```

Docker Compose waits for `postgres` health, runs `alembic upgrade head`, and starts `uvicorn` on port `8000`.

### 2. Create the Optional PostgreSQL Test Database

To also run `pytest` against PostgreSQL inside Docker:

```bash
docker compose exec postgres psql -U sentinel -d sentinel -c "CREATE DATABASE sentinel_test;"
```

Then run tests inside the `api` container:

```bash
docker compose exec -e TEST_DATABASE_URL="postgresql+psycopg://sentinel:sentinel_dev_password@postgres:5432/sentinel_test" api pytest -v
```

---

## Running Automated Tests (`pytest`)

### Fast In-Memory SQLite Run (Default)

```bash
pytest -v
```

*(Also works from the repository root via `pytest backend/tests -v` thanks to `backend/pytest.ini`.)*

### Live PostgreSQL Verification Run

Ensure `sentinel_test` exists, then run:

**Linux / macOS:**
```bash
TEST_DATABASE_URL="postgresql+psycopg://sentinel:sentinel_dev_password@localhost:5432/sentinel_test" pytest -v
```

**Windows (PowerShell):**
```powershell
$env:TEST_DATABASE_URL="postgresql+psycopg://sentinel:sentinel_dev_password@localhost:5432/sentinel_test"
pytest -v
```

---

## Smoke Test (Synthetic Data)

### 1. Seed a Sample Workspace

Run via local `psql` (or `docker compose exec -T postgres psql -U sentinel -d sentinel`):

```sql
INSERT INTO workspaces (id, slug, name, region, retention_days, created_at)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'alpha-secops',
  'Alpha SecOps',
  'eu-central-1',
  365,
  NOW()
)
ON CONFLICT (id) DO NOTHING;
```

### 2. Ingest and Search a Synthetic CloudTrail Event

**Linux / macOS (`curl`) — PowerShell users can use `curl.exe`:**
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

Then verify event search (including PostgreSQL `JSONB::text` matching):

```bash
curl -X POST http://localhost:8000/api/v1/events/search \
  -H "Content-Type: application/json" \
  -d '{
    "workspace_id": "11111111-1111-1111-1111-111111111111",
    "query": "m.kovalenko"
  }'
```
