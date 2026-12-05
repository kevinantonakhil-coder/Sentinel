from dataclasses import dataclass, field
from datetime import datetime, timezone
import ipaddress
from typing import Any
import uuid
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models.entity import Entity, EntityIdentifier, EntityIdentityHistory
from ..normalizers.ocsf import NormalizedOCSFEvent


@dataclass
class IdentifierSpec:
    namespace: str
    identifier_type: str
    identifier_value: str
    is_unambiguous: bool


@dataclass
class EntityCandidate:
    entity_type: str
    display_name: str
    primary_identifier: IdentifierSpec
    secondary_identifiers: list[IdentifierSpec] = field(default_factory=list)
    attributes: dict[str, Any] = field(default_factory=dict)
    source_system: str = "unknown"
    role_in_event: str = "observed"


def _is_private_ip(ip_str: str) -> bool:
    try:
        addr = ipaddress.ip_address(ip_str)
        return addr.is_private or addr.is_loopback or addr.is_link_local
    except ValueError:
        return True


def _normalize_value(identifier_type: str, value: str) -> str:
    cleaned = value.strip()
    if identifier_type in ("upn_email", "fqdn", "domain", "sha256"):
        return cleaned.lower().rstrip(".")
    return cleaned


class EntityResolver:
    """
    Implements Option A: Workspace-scoped canonical entity identity
    using an `entity_identifiers` registry.

    - Type-aware & namespace-aware matching on globally unambiguous identifiers.
    - Never merges entities based on bare display names alone.
    - Preserves all source identifiers and writes an immutable decision trail
      to `entity_identity_history`.
    """

    def resolve_candidate(
        self,
        db: Session,
        workspace_id: uuid.UUID,
        candidate: EntityCandidate,
        observed_at: datetime,
        supporting_event_id: uuid.UUID | None = None,
    ) -> Entity:
        primary = candidate.primary_identifier
        norm_primary_val = _normalize_value(primary.identifier_type, primary.identifier_value)
        all_specs = [
            IdentifierSpec(
                namespace=primary.namespace,
                identifier_type=primary.identifier_type,
                identifier_value=norm_primary_val,
                is_unambiguous=primary.is_unambiguous,
            ),
            *[
                IdentifierSpec(
                    namespace=sec.namespace,
                    identifier_type=sec.identifier_type,
                    identifier_value=_normalize_value(sec.identifier_type, sec.identifier_value),
                    is_unambiguous=sec.is_unambiguous,
                )
                for sec in candidate.secondary_identifiers
            ],
        ]

        matched_entity: Entity | None = None
        matched_spec: IdentifierSpec | None = None

        # 1. Exact lookup on unambiguous identifiers first, then scoped local identifier
        for spec in all_specs:
            stmt = select(EntityIdentifier).where(
                EntityIdentifier.workspace_id == workspace_id,
                EntityIdentifier.entity_type == candidate.entity_type,
                EntityIdentifier.namespace == spec.namespace,
                EntityIdentifier.identifier_type == spec.identifier_type,
                EntityIdentifier.identifier_value == spec.identifier_value,
            )
            existing_ident = db.execute(stmt).scalar_one_or_none()
            if existing_ident is not None:
                matched_entity = db.get(Entity, existing_ident.entity_id)
                matched_spec = spec
                existing_ident.last_seen_at = observed_at
                break

        if matched_entity is not None and matched_spec is not None:
            matched_entity.last_seen_at = max(
                matched_entity.last_seen_at.replace(tzinfo=timezone.utc)
                if matched_entity.last_seen_at.tzinfo is None
                else matched_entity.last_seen_at,
                observed_at,
            )
            merged_attrs = dict(matched_entity.attributes or {})
            for k, v in candidate.attributes.items():
                if k not in merged_attrs and v is not None:
                    merged_attrs[k] = v
            matched_entity.attributes = merged_attrs

            db.add(
                EntityIdentityHistory(
                    workspace_id=workspace_id,
                    entity_id=matched_entity.id,
                    decision="matched_existing",
                    namespace=matched_spec.namespace,
                    matched_identifier_type=matched_spec.identifier_type,
                    matched_identifier_value=matched_spec.identifier_value,
                    source_system=candidate.source_system,
                    supporting_event_id=supporting_event_id,
                    reason=(
                        f"Matched existing {candidate.entity_type} via "
                        f"{matched_spec.namespace}:{matched_spec.identifier_type}={matched_spec.identifier_value}."
                    ),
                    recorded_at=observed_at,
                )
            )

            # Attach any newly discovered identifiers to the canonical entity
            for spec in all_specs:
                exists_stmt = select(EntityIdentifier).where(
                    EntityIdentifier.workspace_id == workspace_id,
                    EntityIdentifier.entity_type == candidate.entity_type,
                    EntityIdentifier.namespace == spec.namespace,
                    EntityIdentifier.identifier_type == spec.identifier_type,
                    EntityIdentifier.identifier_value == spec.identifier_value,
                )
                if db.execute(exists_stmt).scalar_one_or_none() is None:
                    db.add(
                        EntityIdentifier(
                            workspace_id=workspace_id,
                            entity_id=matched_entity.id,
                            entity_type=candidate.entity_type,
                            namespace=spec.namespace,
                            identifier_type=spec.identifier_type,
                            identifier_value=spec.identifier_value,
                            source_system=candidate.source_system,
                            is_primary=False,
                            confidence=1.0 if spec.is_unambiguous else 0.75,
                            first_seen_at=observed_at,
                            last_seen_at=observed_at,
                        )
                    )
                    db.add(
                        EntityIdentityHistory(
                            workspace_id=workspace_id,
                            entity_id=matched_entity.id,
                            decision="identifier_added",
                            namespace=spec.namespace,
                            matched_identifier_type=spec.identifier_type,
                            matched_identifier_value=spec.identifier_value,
                            source_system=candidate.source_system,
                            supporting_event_id=supporting_event_id,
                            reason=f"Attached secondary identifier from {candidate.source_system}.",
                            recorded_at=observed_at,
                        )
                    )
            db.flush()
            return matched_entity

        # 2. Not found: verify whether another entity shares display_name (for ambiguity auditability)
        same_display = db.execute(
            select(Entity).where(
                Entity.workspace_id == workspace_id,
                Entity.entity_type == candidate.entity_type,
                Entity.display_name == candidate.display_name,
            )
        ).scalars().first()

        canonical_key = f"{primary.namespace}:{primary.identifier_type}:{norm_primary_val}"
        new_entity = Entity(
            workspace_id=workspace_id,
            entity_type=candidate.entity_type,
            canonical_key=canonical_key,
            display_name=candidate.display_name,
            attributes=candidate.attributes,
            provenance={
                "created_by_source": candidate.source_system,
                "supporting_event_id": str(supporting_event_id) if supporting_event_id else None,
            },
            first_seen_at=observed_at,
            last_seen_at=observed_at,
        )
        db.add(new_entity)
        db.flush()

        for idx, spec in enumerate(all_specs):
            db.add(
                EntityIdentifier(
                    workspace_id=workspace_id,
                    entity_id=new_entity.id,
                    entity_type=candidate.entity_type,
                    namespace=spec.namespace,
                    identifier_type=spec.identifier_type,
                    identifier_value=spec.identifier_value,
                    source_system=candidate.source_system,
                    is_primary=(idx == 0),
                    confidence=1.0 if spec.is_unambiguous else 0.75,
                    first_seen_at=observed_at,
                    last_seen_at=observed_at,
                )
            )

        decision = "ambiguity_kept_separate" if same_display is not None else "created"
        reason = (
            f"Kept separate from existing {candidate.entity_type} '{candidate.display_name}' ({same_display.id}) "
            f"because display names alone are not merged across distinct namespaces/identifiers."
            if same_display is not None
            else f"Created canonical {candidate.entity_type} entity from {candidate.source_system}."
        )
        db.add(
            EntityIdentityHistory(
                workspace_id=workspace_id,
                entity_id=new_entity.id,
                decision=decision,
                namespace=primary.namespace,
                matched_identifier_type=primary.identifier_type,
                matched_identifier_value=norm_primary_val,
                source_system=candidate.source_system,
                supporting_event_id=supporting_event_id,
                reason=reason,
                recorded_at=observed_at,
            )
        )
        db.flush()
        return new_entity


def extract_entity_candidates(
    ocsf_event: NormalizedOCSFEvent,
    event_id: uuid.UUID,
) -> list[EntityCandidate]:
    """Extracts typed, namespace-aware EntityCandidates from a normalized OCSF event."""
    candidates: list[EntityCandidate] = []
    source = ocsf_event.source_system

    # Always represent the event itself as a security_event entity node for graph linkage
    candidates.append(
        EntityCandidate(
            entity_type="security_event",
            display_name=ocsf_event.event_uid,
            primary_identifier=IdentifierSpec(
                namespace="sentinel_event",
                identifier_type="event_id",
                identifier_value=str(event_id),
                is_unambiguous=True,
            ),
            secondary_identifiers=[
                IdentifierSpec(
                    namespace=f"source:{source}",
                    identifier_type="source_event_uid",
                    identifier_value=ocsf_event.event_uid,
                    is_unambiguous=False,
                )
            ],
            attributes={"class_uid": ocsf_event.class_uid, "severity_id": ocsf_event.severity_id},
            source_system=source,
            role_in_event="event",
        )
    )

    # Host candidate (used to scope local ambiguous usernames)
    src_host = ocsf_event.src_endpoint.get("hostname")
    sensor_uid = ocsf_event.src_endpoint.get("instance_uid")
    host_scope = str(sensor_uid or src_host or source)
    if src_host or sensor_uid:
        if sensor_uid:
            primary_host = IdentifierSpec("edr_sensor", "sensor_uid", str(sensor_uid), True)
            secondary_host = (
                [IdentifierSpec("host_short", "hostname", str(src_host), False)] if src_host else []
            )
        elif src_host and "." in str(src_host):
            primary_host = IdentifierSpec("dns_host", "fqdn", str(src_host), True)
            secondary_host = []
        else:
            primary_host = IdentifierSpec(f"local_host:{source}", "short_hostname", str(src_host), False)
            secondary_host = []

        candidates.append(
            EntityCandidate(
                entity_type="host",
                display_name=str(src_host or sensor_uid),
                primary_identifier=primary_host,
                secondary_identifiers=secondary_host,
                source_system=source,
                role_in_event="src_host",
            )
        )

    # User candidate (never merge bare local usernames like 'admin' across hosts)
    user_obj = ocsf_event.actor.get("user") if isinstance(ocsf_event.actor, dict) else None
    if isinstance(user_obj, dict) and (user_obj.get("email_addr") or user_obj.get("uid") or user_obj.get("name")):
        email = user_obj.get("email_addr")
        uid = user_obj.get("uid")
        name = user_obj.get("name") or email or uid
        sec_ids: list[IdentifierSpec] = []

        if uid and (str(uid).startswith("arn:") or len(str(uid)) > 12):
            primary_user = IdentifierSpec("iam_global", "account_uid", str(uid), True)
            if email:
                sec_ids.append(IdentifierSpec("identity_email", "upn_email", str(email), True))
        elif email:
            primary_user = IdentifierSpec("identity_email", "upn_email", str(email), True)
            if uid:
                sec_ids.append(IdentifierSpec(f"idp:{source}", "source_user_id", str(uid), True))
        else:
            # Ambiguous local name -> strictly scoped to host/source namespace
            primary_user = IdentifierSpec(
                namespace=f"local:{host_scope}",
                identifier_type="local_username",
                identifier_value=str(name),
                is_unambiguous=False,
            )

        candidates.append(
            EntityCandidate(
                entity_type="user",
                display_name=str(name),
                primary_identifier=primary_user,
                secondary_identifiers=sec_ids,
                attributes={"type": user_obj.get("type")} if user_obj.get("type") else {},
                source_system=source,
                role_in_event="actor_user",
            )
        )

    # Source IP candidate
    src_ip = ocsf_event.src_endpoint.get("ip")
    if src_ip:
        ip_str = str(src_ip)
        ns = f"private_net:{source}" if _is_private_ip(ip_str) else "global_internet"
        candidates.append(
            EntityCandidate(
                entity_type="ip",
                display_name=ip_str,
                primary_identifier=IdentifierSpec(ns, "ip_address", ip_str, not _is_private_ip(ip_str)),
                source_system=source,
                role_in_event="src_ip",
            )
        )

    # Domain candidate (e.g. DNS query)
    dns_query = ocsf_event.normalized_attributes.get("dns_query")
    if dns_query:
        candidates.append(
            EntityCandidate(
                entity_type="domain",
                display_name=str(dns_query).lower(),
                primary_identifier=IdentifierSpec("dns", "fqdn", str(dns_query), True),
                source_system=source,
                role_in_event="dst_domain",
            )
        )

    # Cloud Resource candidate
    role_arn = ocsf_event.normalized_attributes.get("role_arn")
    bucket = ocsf_event.normalized_attributes.get("bucket")
    if role_arn or bucket:
        res_val = str(role_arn or f"s3://{bucket}")
        candidates.append(
            EntityCandidate(
                entity_type="cloud_resource",
                display_name=res_val,
                primary_identifier=IdentifierSpec("cloud_arn", "resource_uri", res_val, True),
                source_system=source,
                role_in_event="cloud_resource",
            )
        )

    # File candidate
    file_hashes = ocsf_event.file_obj.get("hashes") if isinstance(ocsf_event.file_obj, dict) else None
    file_name = ocsf_event.file_obj.get("name") if isinstance(ocsf_event.file_obj, dict) else None
    file_path = ocsf_event.file_obj.get("path") if isinstance(ocsf_event.file_obj, dict) else None
    if file_hashes and isinstance(file_hashes, list) and file_hashes[0].get("value"):
        sha = str(file_hashes[0]["value"])
        candidates.append(
            EntityCandidate(
                entity_type="file",
                display_name=str(file_name or sha[:16]),
                primary_identifier=IdentifierSpec("content_hash", "sha256", sha, True),
                attributes={"path": file_path} if file_path else {},
                source_system=source,
                role_in_event="file",
            )
        )
    elif file_path or file_name:
        path_val = str(file_path or file_name)
        candidates.append(
            EntityCandidate(
                entity_type="file",
                display_name=str(file_name or path_val),
                primary_identifier=IdentifierSpec(f"host_fs:{host_scope}", "file_path", path_val, False),
                source_system=source,
                role_in_event="file",
            )
        )

    return candidates
