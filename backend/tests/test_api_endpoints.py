from fastapi.testclient import TestClient

from app.models import SchemaVersion, Workspace


def test_full_ingestion_search_entity_and_graph_explore_flow(
    client: TestClient, ws_a: Workspace, ocsf_schema: SchemaVersion
) -> None:
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    ingest_payload = {
        "workspace_id": str(ws_a.id),
        "source_system": "aws-cloudtrail",
        "source_category": "Cloud IAM",
        "raw_event": {
            "eventID": "ct-api-100",
            "eventTime": "2026-12-04T21:15:00Z",
            "eventName": "AssumeRole",
            "sourceIPAddress": "185.220.101.44",
            "severity": "high",
            "userIdentity": {
                "arn": "arn:aws:sts::9042188201:assumed-role/Platform/m.kovalenko",
                "email": "m.kovalenko@corp.internal",
            },
            "requestParameters": {
                "roleArn": "arn:aws:iam::9042188201:role/ProdBreakGlassAdmin",
            },
            "customTraceHeader": "abc-123",
        },
    }

    resp = client.post("/api/v1/events/ingest", json=ingest_payload)
    assert resp.status_code == 201
    body = resp.json()
    event_id = body["event"]["id"]
    assert body["event"]["class_uid"] == 6003
    assert body["event"]["unmapped"]["customTraceHeader"] == "abc-123"
    assert len(body["resolved_entity_ids"]) >= 4
    assert body["created_relationship_count"] >= 3

    # Duplicate event_uid in same workspace returns 409 conflict envelope
    dup_resp = client.post("/api/v1/events/ingest", json=ingest_payload)
    assert dup_resp.status_code == 409
    assert dup_resp.json()["error"]["code"] == "duplicate_event"

    # Retrieve single event
    get_ev = client.get(f"/api/v1/events/{event_id}?workspace_id={ws_a.id}")
    assert get_ev.status_code == 200
    assert get_ev.json()["event_uid"] == "ct-api-100"

    # List events with pagination
    list_ev = client.get(f"/api/v1/events?workspace_id={ws_a.id}&limit=10&offset=0")
    assert list_ev.status_code == 200
    assert list_ev.json()["pagination"]["total"] == 1

    # Search events
    search_resp = client.post(
        "/api/v1/events/search",
        json={
            "workspace_id": str(ws_a.id),
            "query": "m.kovalenko",
            "severity_ids": [4],
            "limit": 10,
            "offset": 0,
        },
    )
    assert search_resp.status_code == 200
    assert search_resp.json()["pagination"]["total"] == 1

    # List entities & retrieve user entity detail + relationships
    entities_resp = client.get(f"/api/v1/entities?workspace_id={ws_a.id}&entity_type=user")
    assert entities_resp.status_code == 200
    assert entities_resp.json()["pagination"]["total"] == 1
    user_entity_id = entities_resp.json()["items"][0]["id"]

    detail_resp = client.get(f"/api/v1/entities/{user_entity_id}?workspace_id={ws_a.id}")
    assert detail_resp.status_code == 200
    assert len(detail_resp.json()["identifiers"]) >= 2
    assert len(detail_resp.json()["identity_history"]) >= 1

    rels_resp = client.get(
        f"/api/v1/entities/{user_entity_id}/relationships?workspace_id={ws_a.id}&assertion_type=confirmed"
    )
    assert rels_resp.status_code == 200
    assert rels_resp.json()["pagination"]["total"] >= 2
    for edge in rels_resp.json()["items"]:
        assert edge["assertion_type"] == "confirmed"
        assert len(edge["evidence_items"]) >= 1

    # Graph exploration (depth 2)
    explore_resp = client.get(
        f"/api/v1/relationships/explore?workspace_id={ws_a.id}&root_entity_id={user_entity_id}&depth=2"
    )
    assert explore_resp.status_code == 200
    explore_data = explore_resp.json()
    assert explore_data["root_entity_id"] == user_entity_id
    assert len(explore_data["nodes"]) >= 3
    assert len(explore_data["edges"]) >= 2


def test_invalid_inputs_return_consistent_error_envelope(
    client: TestClient, ws_a: Workspace
) -> None:
    bad_ingest = client.post(
        "/api/v1/events/ingest",
        json={
            "workspace_id": str(ws_a.id),
            "source_system": "okta",
            "raw_event": {"action": "login"},  # missing timestamp
        },
    )
    assert bad_ingest.status_code == 422
    assert bad_ingest.json()["error"]["code"] == "validation_error"

    bad_depth = client.get(
        f"/api/v1/relationships/explore?workspace_id={ws_a.id}&root_entity_id={ws_a.id}&depth=9"
    )
    assert bad_depth.status_code == 422
    assert bad_depth.json()["error"]["code"] == "validation_error"
