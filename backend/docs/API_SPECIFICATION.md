# SENTINEL REST API Specification (`API_SPECIFICATION.md`)

Base Prefix: `/api/v1`  
Content-Type: `application/json`

All workspace-scoped endpoints enforce strict tenant isolation via `workspace_id`. Requests referencing an unknown workspace return `404`; cross-workspace references return `404` or `403`.

---

## 1. Consistent Error Envelope

```json
{
  "error": {
    "code": "validation_error",
    "message": "Request validation failed",
    "details": [{ "field": "raw_event.timestamp", "reason": "Invalid ISO-8601 timestamp" }]
  }
}
```

---

## 2. Endpoints

### A. Health Check
- `GET /api/v1/health` → `200 OK` `{ "status": "ok", "service": "SENTINEL API" }`

### B. Event Ingestion
- `POST /api/v1/events/ingest` (`201 Created`)
- **Request Body:**
  ```json
  {
    "workspace_id": "11111111-1111-1111-1111-111111111111",
    "source_system": "aws-cloudtrail",
    "source_category": "Cloud IAM",
    "raw_event": {
      "eventTime": "2026-12-04T19:42:18Z",
      "eventName": "AssumeRole",
      "sourceIPAddress": "185.220.101.44",
      "userIdentity": {
        "arn": "arn:aws:sts::9042188201:assumed-role/CloudPlatformEngineer/m.kovalenko",
        "email": "m.kovalenko@corp.internal"
      },
      "requestParameters": {
        "roleArn": "arn:aws:iam::9042188201:role/ProdBreakGlassAdmin"
      },
      "customVendorTag": "preserved-in-unmapped"
    }
  }
  ```
- **Behavior:** Normalizes into OCSF v1.3, preserves `raw_data` & `unmapped`, resolves entities via `EntityResolver`, creates confirmed `entity_relationships` + `relationship_evidence`, and returns the normalized event + resolved entity IDs + created relationship count.

### C. Event Retrieval & Search
- `GET /api/v1/events?workspace_id=...&severity_id=...&class_uid=...&limit=25&offset=0`
- `GET /api/v1/events/{event_id}?workspace_id=...`
- `POST /api/v1/events/search`
  - **Body:** `{ "workspace_id": "...", "query": "m.kovalenko", "severity_ids": [4, 5], "class_uids": [3002, 6003], "start_time": "...", "end_time": "...", "limit": 25, "offset": 0 }`
- **Response:** Paginated `{ "items": [...], "pagination": { "total": 12, "limit": 25, "offset": 0 } }`.

### D. Entity Retrieval & Relationships
- `GET /api/v1/entities?workspace_id=...&entity_type=...&q=...&limit=25&offset=0`
- `GET /api/v1/entities/{entity_id}?workspace_id=...`
  - Returns canonical entity, all registered `entity_identifiers`, and recent `entity_identity_history`.
- `GET /api/v1/entities/{entity_id}/relationships?workspace_id=...&assertion_type=confirmed|inferred&limit=50&offset=0`
  - Returns edges incident on `entity_id` along with `evidence` references.

### E. Relationship Exploration
- `GET /api/v1/relationships?workspace_id=...&relationship_type=...&assertion_type=...&limit=50&offset=0`
- `GET /api/v1/relationships/explore?workspace_id=...&root_entity_id=...&depth=2&assertion_type=...`
  - Performs bounded multi-hop traversal (`depth` 1–3) within the workspace and returns `{ "root_entity_id": "...", "nodes": [...], "edges": [...] }` with supporting evidence on every edge.
