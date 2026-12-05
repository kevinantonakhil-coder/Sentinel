from datetime import datetime, timezone
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Entity, EntityIdentifier, EntityIdentityHistory, Workspace
from app.normalizers.ocsf import normalize_raw_event_to_ocsf
from app.services.entity_resolver import EntityResolver, extract_entity_candidates


def test_cross_source_merges_on_unambiguous_email_and_records_provenance(
    db_session: Session, ws_a: Workspace
) -> None:
    resolver = EntityResolver()
    t1 = datetime(2026, 12, 4, 18, 0, tzinfo=timezone.utc)
    t2 = datetime(2026, 12, 4, 19, 0, tzinfo=timezone.utc)

    ev1 = normalize_raw_event_to_ocsf(
        {
            "timestamp": t1.isoformat(),
            "action": "UserLogin",
            "userName": "M.Kovalenko@CORP.INTERNAL",
            "user_uid": "00u9123abc",
            "sourceIp": "198.51.100.77",
        },
        source_system="okta-system-log",
    )
    ev2 = normalize_raw_event_to_ocsf(
        {
            "eventTime": t2.isoformat(),
            "eventName": "AssumeRole",
            "sourceIPAddress": "198.51.100.77",
            "userIdentity": {
                "arn": "arn:aws:sts::9042188201:assumed-role/Platform/m.kovalenko",
                "email": "m.kovalenko@corp.internal",
            },
        },
        source_system="aws-cloudtrail",
    )

    import uuid

    for c in extract_entity_candidates(ev1, uuid.uuid4()):
        resolver.resolve_candidate(db_session, ws_a.id, c, t1)
    for c in extract_entity_candidates(ev2, uuid.uuid4()):
        resolver.resolve_candidate(db_session, ws_a.id, c, t2)
    db_session.commit()

    users = (
        db_session.execute(
            select(Entity).where(Entity.workspace_id == ws_a.id, Entity.entity_type == "user")
        )
        .scalars()
        .all()
    )
    assert len(users) == 1

    user = users[0]
    idents = (
        db_session.execute(
            select(EntityIdentifier).where(EntityIdentifier.entity_id == user.id)
        )
        .scalars()
        .all()
    )
    ident_types = {i.identifier_type for i in idents}
    assert "upn_email" in ident_types
    assert "account_uid" in ident_types

    history = (
        db_session.execute(
            select(EntityIdentityHistory).where(EntityIdentityHistory.entity_id == user.id)
        )
        .scalars()
        .all()
    )
    decisions = {h.decision for h in history}
    assert "created" in decisions
    assert "matched_existing" in decisions
    assert "identifier_added" in decisions


def test_identical_local_display_names_on_different_hosts_never_merge(
    db_session: Session, ws_a: Workspace
) -> None:
    resolver = EntityResolver()
    t1 = datetime(2026, 12, 4, 18, 0, tzinfo=timezone.utc)
    t2 = datetime(2026, 12, 4, 18, 5, tzinfo=timezone.utc)

    ev_host1 = normalize_raw_event_to_ocsf(
        {
            "timestamp": t1.isoformat(),
            "action": "UserLogin",
            "user": "admin",
            "computerName": "WKSTN-01",
            "sensorId": "sensor-111",
        },
        source_system="windows-security",
    )
    ev_host2 = normalize_raw_event_to_ocsf(
        {
            "timestamp": t2.isoformat(),
            "action": "UserLogin",
            "user": "admin",
            "computerName": "WKSTN-02",
            "sensorId": "sensor-222",
        },
        source_system="windows-security",
    )

    import uuid

    for c in extract_entity_candidates(ev_host1, uuid.uuid4()):
        resolver.resolve_candidate(db_session, ws_a.id, c, t1)
    for c in extract_entity_candidates(ev_host2, uuid.uuid4()):
        resolver.resolve_candidate(db_session, ws_a.id, c, t2)
    db_session.commit()

    users = (
        db_session.execute(
            select(Entity).where(Entity.workspace_id == ws_a.id, Entity.entity_type == "user")
        )
        .scalars()
        .all()
    )
    assert len(users) == 2
    assert all(u.display_name == "admin" for u in users)

    history = (
        db_session.execute(
            select(EntityIdentityHistory).where(
                EntityIdentityHistory.workspace_id == ws_a.id,
                EntityIdentityHistory.decision == "ambiguity_kept_separate",
            )
        )
        .scalars()
        .all()
    )
    assert len(history) == 1
