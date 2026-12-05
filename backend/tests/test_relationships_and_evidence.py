from datetime import datetime, timezone
import uuid
import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import PayloadValidationError
from app.models import (
    Entity,
    EntityRelationship,
    RelationshipEvidence,
    SchemaVersion,
    SecurityEvent,
    Workspace,
)
from app.services.relationship_service import record_relationship_with_evidence


def test_confirmed_and_inferred_relationships_require_evidence(
    db_session: Session, ws_a: Workspace, ocsf_schema: SchemaVersion
) -> None:
    now = datetime(2026, 12, 4, 20, 0, tzinfo=timezone.utc)
    user = Entity(
        workspace_id=ws_a.id,
        entity_type="user",
        canonical_key="identity_email:upn_email:sec@corp.internal",
        display_name="sec@corp.internal",
        first_seen_at=now,
        last_seen_at=now,
    )
    host = Entity(
        workspace_id=ws_a.id,
        entity_type="host",
        canonical_key="dns_host:fqdn:bastion-01.corp.internal",
        display_name="bastion-01.corp.internal",
        first_seen_at=now,
        last_seen_at=now,
    )
    ev = SecurityEvent(
        workspace_id=ws_a.id,
        schema_version_id=ocsf_schema.id,
        event_uid="evt-rel-1",
        category_uid=3,
        class_uid=3002,
        activity_id=1,
        type_uid=300201,
        severity_id=3,
        status_id=1,
        event_time=now,
        source_system="okta-system-log",
    )
    db_session.add_all([user, host, ev])
    db_session.commit()

    # Missing evidence ref must fail
    with pytest.raises(PayloadValidationError):
        record_relationship_with_evidence(
            db=db_session,
            workspace_id=ws_a.id,
            source_entity=user,
            target_entity=host,
            relationship_type="accessed",
            assertion_type="confirmed",
            confidence=1.0,
            observed_at=now,
            provenance="test",
            evidence_ref="",
        )

    confirmed_rel, created_1 = record_relationship_with_evidence(
        db=db_session,
        workspace_id=ws_a.id,
        source_entity=user,
        target_entity=host,
        relationship_type="accessed",
        assertion_type="confirmed",
        confidence=1.0,
        observed_at=now,
        provenance="okta-system-log",
        event_id=ev.id,
        evidence_type="security_event",
        evidence_ref=str(ev.id),
        notes="Confirmed login event",
    )
    inferred_rel, created_2 = record_relationship_with_evidence(
        db=db_session,
        workspace_id=ws_a.id,
        source_entity=user,
        target_entity=host,
        relationship_type="accessed",
        assertion_type="inferred",
        confidence=0.65,
        observed_at=now,
        provenance="correlation_rule:lateral_hint",
        evidence_type="correlation_rule",
        evidence_ref="rule-lateral-04",
        notes="Inferred lateral pattern",
    )
    db_session.commit()

    assert created_1 is True
    assert created_2 is True
    assert confirmed_rel.id != inferred_rel.id
    assert confirmed_rel.assertion_type == "confirmed"
    assert inferred_rel.assertion_type == "inferred"
    assert len(confirmed_rel.evidence_items) == 1
    assert len(inferred_rel.evidence_items) == 1


def test_database_constraints_block_self_loop_bad_confidence_and_bad_severity(
    db_session: Session, ws_a: Workspace, ocsf_schema: SchemaVersion
) -> None:
    now = datetime(2026, 12, 4, 20, 0, tzinfo=timezone.utc)
    ent = Entity(
        workspace_id=ws_a.id,
        entity_type="host",
        canonical_key="dns_host:fqdn:db-01.corp.internal",
        display_name="db-01.corp.internal",
        first_seen_at=now,
        last_seen_at=now,
    )
    db_session.add(ent)
    db_session.commit()

    # 1. Self-loop rejected at DB CHECK constraint
    db_session.add(
        EntityRelationship(
            workspace_id=ws_a.id,
            source_entity_id=ent.id,
            target_entity_id=ent.id,
            relationship_type="associated_with",
            assertion_type="confirmed",
            confidence=1.0,
            first_observed_at=now,
            last_observed_at=now,
            provenance="test",
        )
    )
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()

    # 2. Confidence > 1.0 rejected
    ent2 = Entity(
        workspace_id=ws_a.id,
        entity_type="ip",
        canonical_key="global_internet:ip_address:198.51.100.99",
        display_name="198.51.100.99",
        first_seen_at=now,
        last_seen_at=now,
    )
    db_session.add(ent2)
    db_session.commit()

    db_session.add(
        EntityRelationship(
            workspace_id=ws_a.id,
            source_entity_id=ent.id,
            target_entity_id=ent2.id,
            relationship_type="communicated_with",
            assertion_type="inferred",
            confidence=1.5,
            first_observed_at=now,
            last_observed_at=now,
            provenance="test",
        )
    )
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()

    # 3. Invalid OCSF severity_id rejected
    db_session.add(
        SecurityEvent(
            workspace_id=ws_a.id,
            schema_version_id=ocsf_schema.id,
            event_uid="bad-sev-01",
            category_uid=4,
            class_uid=4001,
            activity_id=3,
            type_uid=400103,
            severity_id=42,
            status_id=0,
            event_time=now,
            source_system="firewall",
        )
    )
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()
