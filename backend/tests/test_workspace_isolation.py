from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import DataSource, SchemaVersion, Workspace


def test_strict_workspace_isolation_across_events_entities_and_relationships(
    client: TestClient,
    db_session: Session,
    ws_a: Workspace,
    ws_b: Workspace,
    ocsf_schema: SchemaVersion,
) -> None:
    ds_a = DataSource(
        workspace_id=ws_a.id,
        name="aws-cloudtrail-alpha",
        vendor="AWS",
        source_type="cloud_audit",
    )
    db_session.add(ds_a)
    db_session.commit()

    # Cross-workspace data_source_id must be rejected with 404
    cross_ds_resp = client.post(
        "/api/v1/events/ingest",
        json={
            "workspace_id": str(ws_b.id),
            "source_system": "aws-cloudtrail",
            "data_source_id": str(ds_a.id),
            "raw_event": {"timestamp": "2026-12-04T22:00:00Z", "eventName": "AssumeRole"},
        },
    )
    assert cross_ds_resp.status_code == 404

    # Ingest legitimate event into workspace A
    ingest_a = client.post(
        "/api/v1/events/ingest",
        json={
            "workspace_id": str(ws_a.id),
            "source_system": "okta-system-log",
            "data_source_id": str(ds_a.id),
            "raw_event": {
                "eventID": "iso-evt-1",
                "timestamp": "2026-12-04T22:05:00Z",
                "action": "UserLogin",
                "userName": "isolated.user@alpha.internal",
                "sourceIp": "198.51.100.50",
            },
        },
    )
    assert ingest_a.status_code == 201
    event_a_id = ingest_a.json()["event"]["id"]
    entity_a_id = ingest_a.json()["resolved_entity_ids"][0]

    # Workspace B cannot list, read, search, or explore Workspace A records
    assert client.get(f"/api/v1/events?workspace_id={ws_b.id}").json()["pagination"]["total"] == 0
    assert client.get(f"/api/v1/events/{event_a_id}?workspace_id={ws_b.id}").status_code == 404
    assert (
        client.post(
            "/api/v1/events/search",
            json={"workspace_id": str(ws_b.id), "query": "isolated.user"},
        ).json()["pagination"]["total"]
        == 0
    )
    assert client.get(f"/api/v1/entities?workspace_id={ws_b.id}").json()["pagination"]["total"] == 0
    assert client.get(f"/api/v1/entities/{entity_a_id}?workspace_id={ws_b.id}").status_code == 404
    assert (
        client.get(
            f"/api/v1/entities/{entity_a_id}/relationships?workspace_id={ws_b.id}"
        ).status_code
        == 404
    )
    assert (
        client.get(
            f"/api/v1/relationships/explore?workspace_id={ws_b.id}&root_entity_id={entity_a_id}"
        ).status_code
        == 404
    )
    assert (
        client.get(f"/api/v1/relationships?workspace_id={ws_b.id}").json()["pagination"]["total"] == 0
    )
