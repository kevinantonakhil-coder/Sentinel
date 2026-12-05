from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import json
from typing import Any

from ..core.config import settings
from ..core.errors import PayloadValidationError
from ..core.security import validate_untrusted_raw_event

SEVERITY_TO_OCSF: dict[str, int] = {
    "unknown": 0,
    "info": 1,
    "informational": 1,
    "low": 2,
    "medium": 3,
    "warn": 3,
    "warning": 3,
    "high": 4,
    "critical": 5,
    "fatal": 6,
}

OUTCOME_TO_STATUS_ID: dict[str, int] = {
    "unknown": 0,
    "success": 1,
    "allow": 1,
    "allowed": 1,
    "ok": 1,
    "failure": 2,
    "fail": 2,
    "failed": 2,
    "denied": 2,
    "blocked": 2,
    "error": 2,
}


@dataclass
class NormalizedOCSFEvent:
    event_uid: str
    category_uid: int
    class_uid: int
    activity_id: int
    type_uid: int
    severity_id: int
    status_id: int
    event_time: datetime
    source_system: str
    message: str
    metadata_json: dict[str, Any]
    actor: dict[str, Any]
    src_endpoint: dict[str, Any]
    dst_endpoint: dict[str, Any]
    cloud: dict[str, Any]
    api: dict[str, Any]
    file_obj: dict[str, Any]
    observables: list[dict[str, Any]]
    normalized_attributes: dict[str, Any]
    unmapped: dict[str, Any]
    raw_data: dict[str, Any]
    processing_metadata: dict[str, Any]


def _parse_event_time(raw_event: dict[str, Any]) -> datetime:
    candidate = (
        raw_event.get("eventTime")
        or raw_event.get("timestamp")
        or raw_event.get("time")
        or raw_event.get("@timestamp")
        or raw_event.get("ts")
    )
    if candidate is None:
        raise PayloadValidationError(
            "Incoming event is missing a recognized timestamp field (eventTime, timestamp, time, @timestamp, ts).",
            details=[{"field": "raw_event.timestamp", "reason": "Missing timestamp"}],
        )

    if isinstance(candidate, (int, float)):
        return datetime.fromtimestamp(float(candidate), tz=timezone.utc)

    if isinstance(candidate, str):
        cleaned = candidate.strip()
        if cleaned.endswith("Z"):
            cleaned = cleaned[:-1] + "+00:00"
        try:
            dt = datetime.fromisoformat(cleaned)
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except ValueError as exc:
            raise PayloadValidationError(
                f"Invalid ISO-8601 timestamp value: '{candidate}'.",
                details=[{"field": "raw_event.timestamp", "reason": "Malformed ISO-8601 timestamp"}],
            ) from exc

    raise PayloadValidationError(
        "Unsupported timestamp data type.",
        details=[{"field": "raw_event.timestamp", "reason": "Expected ISO-8601 string or epoch number"}],
    )


def _resolve_severity_id(raw_event: dict[str, Any]) -> int:
    if isinstance(raw_event.get("severity_id"), int) and raw_event["severity_id"] in (0, 1, 2, 3, 4, 5, 6, 99):
        return raw_event["severity_id"]
    raw_sev = str(raw_event.get("severity") or raw_event.get("level") or "informational").strip().lower()
    return SEVERITY_TO_OCSF.get(raw_sev, 1)


def _resolve_status_id(raw_event: dict[str, Any]) -> int:
    if isinstance(raw_event.get("status_id"), int) and raw_event["status_id"] in (0, 1, 2, 99):
        return raw_event["status_id"]
    raw_outcome = raw_event.get("outcome") or raw_event.get("result") or raw_event.get("status")
    if isinstance(raw_outcome, dict):
        raw_outcome = raw_outcome.get("result") or raw_outcome.get("status")
    if raw_outcome is None and raw_event.get("errorCode"):
        return 2
    if raw_outcome is None:
        return 0
    return OUTCOME_TO_STATUS_ID.get(str(raw_outcome).strip().lower(), 99)


def _classify_ocsf(raw_event: dict[str, Any], source_system: str, source_category: str | None) -> tuple[int, int, int]:
    """Maps incoming telemetry into OCSF v1.3 (category_uid, class_uid, activity_id)."""
    if (
        isinstance(raw_event.get("category_uid"), int)
        and isinstance(raw_event.get("class_uid"), int)
        and isinstance(raw_event.get("activity_id"), int)
    ):
        return raw_event["category_uid"], raw_event["class_uid"], raw_event["activity_id"]

    hint = f"{source_category or ''} {source_system} {raw_event.get('eventName', '')} {raw_event.get('action', '')}".lower()

    if "dns" in hint or raw_event.get("query") or raw_event.get("qtype_name"):
        return (4, 4003, 1)  # Network Activity -> DNS Activity -> Query
    if "cloudtrail" in hint or "iam" in hint or "sts" in hint or "s3" in hint or "api" in hint or "oauth" in hint:
        op = str(raw_event.get("eventName") or raw_event.get("action") or "").lower()
        act = 2 if op.startswith(("get", "list", "describe")) else 1 if op.startswith(("create", "add", "assume")) else 6
        return (6, 6003, act)  # Application Activity -> API Activity
    if "auth" in hint or "okta" in hint or "login" in hint or "logon" in hint or "sso" in hint or "password" in hint:
        return (3, 3002, 1)  # Identity & Access Management -> Authentication -> Logon
    if "powershell" in hint or "process" in hint or raw_event.get("imageFileName") or raw_event.get("parentImage"):
        return (1, 1007, 1)  # System Activity -> Process Activity -> Launch
    if "file" in hint or raw_event.get("file_path"):
        return (1, 1001, 1)  # System Activity -> File System Activity -> Create
    return (4, 4001, 3)  # Network Activity -> Network Activity -> Traffic


def normalize_raw_event_to_ocsf(
    raw_event: dict[str, Any],
    source_system: str,
    source_category: str | None = None,
) -> NormalizedOCSFEvent:
    """
    Normalizes an untrusted raw telemetry event into OCSF v1.3 representation.
    Guarantees lossless preservation via `unmapped` and `raw_data`.
    """
    serialized = validate_untrusted_raw_event(raw_event)
    payload_sha256 = hashlib.sha256(serialized.encode("utf-8")).hexdigest()

    event_time = _parse_event_time(raw_event)
    category_uid, class_uid, activity_id = _classify_ocsf(raw_event, source_system, source_category)
    type_uid = (class_uid * 100) + activity_id
    severity_id = _resolve_severity_id(raw_event)
    status_id = _resolve_status_id(raw_event)

    consumed_keys: set[str] = {
        "category_uid",
        "class_uid",
        "activity_id",
        "type_uid",
        "severity_id",
        "status_id",
        "eventTime",
        "timestamp",
        "time",
        "@timestamp",
        "ts",
        "severity",
        "level",
        "outcome",
        "result",
        "status",
    }

    # Extract User / Actor
    user_identity = raw_event.get("userIdentity") if isinstance(raw_event.get("userIdentity"), dict) else {}
    actor_raw = raw_event.get("actor") if isinstance(raw_event.get("actor"), dict) else {}

    user_name = (
        raw_event.get("userName")
        or raw_event.get("user")
        or actor_raw.get("alternateId")
        or user_identity.get("userName")
        or user_identity.get("principalId")
    )
    user_uid = (
        raw_event.get("user_uid")
        or user_identity.get("arn")
        or actor_raw.get("id")
        or user_identity.get("principalId")
    )
    user_email = raw_event.get("email") or user_identity.get("email") or (
        user_name if isinstance(user_name, str) and "@" in user_name else None
    )

    actor_obj: dict[str, Any] = {}
    if user_name or user_uid or user_email:
        actor_obj["user"] = {
            k: v
            for k, v in {
                "name": user_name,
                "uid": user_uid,
                "email_addr": user_email,
                "type": user_identity.get("type") or raw_event.get("role"),
            }.items()
            if v is not None
        }

    if raw_event.get("imageFileName") or raw_event.get("commandLine") or raw_event.get("parentImage"):
        actor_obj["process"] = {
            k: v
            for k, v in {
                "name": raw_event.get("imageFileName"),
                "cmd_line": raw_event.get("commandLine"),
                "pid": raw_event.get("pid"),
                "parent_process": {"name": raw_event.get("parentImage")}
                if raw_event.get("parentImage")
                else None,
            }.items()
            if v is not None
        }

    consumed_keys.update(
        {"userIdentity", "actor", "userName", "user", "user_uid", "email", "role", "imageFileName", "commandLine", "parentImage", "pid"}
    )

    # Extract Source & Destination Endpoints
    client_raw = raw_event.get("client") if isinstance(raw_event.get("client"), dict) else {}
    src_ip = (
        raw_event.get("sourceIPAddress")
        or raw_event.get("sourceIp")
        or raw_event.get("src_ip")
        or raw_event.get("src")
        or raw_event.get("id.orig_h")
        or client_raw.get("ipAddress")
    )
    src_host = raw_event.get("computerName") or raw_event.get("hostname") or raw_event.get("host")
    src_sensor_uid = raw_event.get("sensorId") or raw_event.get("instanceId")

    src_endpoint: dict[str, Any] = {
        k: v
        for k, v in {
            "ip": src_ip,
            "hostname": src_host,
            "instance_uid": src_sensor_uid,
        }.items()
        if v is not None
    }

    dst_ip = raw_event.get("destinationIp") or raw_event.get("dst") or raw_event.get("id.resp_h")
    dst_port = raw_event.get("dport") or raw_event.get("port")
    dst_host = raw_event.get("dst_host") or raw_event.get("eventSource") or raw_event.get("query")
    dst_endpoint: dict[str, Any] = {
        k: v
        for k, v in {
            "ip": dst_ip,
            "port": dst_port,
            "hostname": dst_host,
        }.items()
        if v is not None
    }
    consumed_keys.update(
        {
            "client",
            "sourceIPAddress",
            "sourceIp",
            "src_ip",
            "src",
            "id.orig_h",
            "computerName",
            "hostname",
            "host",
            "sensorId",
            "instanceId",
            "destinationIp",
            "dst",
            "id.resp_h",
            "dport",
            "port",
            "dst_host",
        }
    )

    # Extract Cloud & API context
    req_params = raw_event.get("requestParameters") if isinstance(raw_event.get("requestParameters"), dict) else {}
    cloud_obj: dict[str, Any] = {}
    if raw_event.get("awsRegion") or raw_event.get("cloud_provider"):
        cloud_obj = {
            k: v
            for k, v in {
                "provider": raw_event.get("cloud_provider") or ("aws" if raw_event.get("awsRegion") else None),
                "region": raw_event.get("awsRegion") or raw_event.get("region"),
                "account": {"uid": raw_event.get("accountId")} if raw_event.get("accountId") else None,
            }.items()
            if v is not None
        }

    api_obj: dict[str, Any] = {}
    operation = raw_event.get("eventName") or raw_event.get("action")
    if operation or raw_event.get("eventSource"):
        api_obj = {
            k: v
            for k, v in {
                "operation": operation,
                "service": {"name": raw_event.get("eventSource")} if raw_event.get("eventSource") else None,
                "request": req_params or None,
            }.items()
            if v is not None
        }
    consumed_keys.update(
        {"awsRegion", "cloud_provider", "region", "accountId", "eventName", "action", "eventSource", "requestParameters"}
    )

    # Extract File context
    file_obj: dict[str, Any] = {}
    if raw_event.get("sha256") or raw_event.get("file_path") or raw_event.get("fileName"):
        file_obj = {
            k: v
            for k, v in {
                "name": raw_event.get("fileName") or raw_event.get("imageFileName"),
                "path": raw_event.get("file_path"),
                "hashes": [{"algorithm": "SHA-256", "value": raw_event["sha256"]}]
                if raw_event.get("sha256")
                else None,
            }.items()
            if v is not None
        }
    consumed_keys.update({"sha256", "file_path", "fileName"})

    # Extract Observables for search & IOC correlation
    observables: list[dict[str, Any]] = []
    if src_ip:
        observables.append({"name": "src_endpoint.ip", "value": str(src_ip), "type": "IP Address", "type_id": 2})
    if dst_ip:
        observables.append({"name": "dst_endpoint.ip", "value": str(dst_ip), "type": "IP Address", "type_id": 2})
    if user_email:
        observables.append({"name": "actor.user.email_addr", "value": str(user_email), "type": "Email Address", "type_id": 5})
    if raw_event.get("query"):
        observables.append({"name": "dns.query.hostname", "value": str(raw_event["query"]), "type": "Hostname", "type_id": 1})
    if raw_event.get("sha256"):
        observables.append({"name": "file.hashes.sha256", "value": str(raw_event["sha256"]), "type": "Hash", "type_id": 8})
    if req_params.get("roleArn"):
        observables.append({"name": "cloud.resource.arn", "value": str(req_params["roleArn"]), "type": "Resource UID", "type_id": 10})

    # Preserve unrecognized keys in unmapped so zero fields are silently dropped
    unmapped = {k: v for k, v in raw_event.items() if k not in consumed_keys}

    event_uid = str(raw_event.get("eventID") or raw_event.get("uid") or raw_event.get("uuid") or payload_sha256[:32])
    message = str(raw_event.get("summary") or raw_event.get("message") or f"{operation or 'SecurityEvent'} from {source_system}")

    metadata_json = {
        "version": settings.default_ocsf_version,
        "uid": event_uid,
        "product": {
            "name": source_system,
            "vendor_name": raw_event.get("vendor") or source_system.split("-")[0],
        },
        "original_time": str(
            raw_event.get("eventTime")
            or raw_event.get("timestamp")
            or raw_event.get("time")
            or event_time.isoformat()
        ),
        "logged_time": datetime.now(timezone.utc).isoformat(),
    }

    normalized_attributes = {
        k: v
        for k, v in {
            "user_agent": raw_event.get("userAgent"),
            "dns_query": raw_event.get("query"),
            "dns_qtype": raw_event.get("qtype_name"),
            "role_arn": req_params.get("roleArn"),
            "bucket": raw_event.get("bucket"),
            "source_category": source_category,
        }.items()
        if v is not None
    }

    processing_metadata = {
        "normalizer_name": "sentinel.ocsf_v1_3",
        "normalizer_version": "0.2.0",
        "validation_status": "valid",
        "payload_sha256": payload_sha256,
        "unmapped_key_count": len(unmapped),
    }

    return NormalizedOCSFEvent(
        event_uid=event_uid,
        category_uid=category_uid,
        class_uid=class_uid,
        activity_id=activity_id,
        type_uid=type_uid,
        severity_id=severity_id,
        status_id=status_id,
        event_time=event_time,
        source_system=source_system,
        message=message,
        metadata_json=metadata_json,
        actor=actor_obj,
        src_endpoint=src_endpoint,
        dst_endpoint=dst_endpoint,
        cloud=cloud_obj,
        api=api_obj,
        file_obj=file_obj,
        observables=observables,
        normalized_attributes=normalized_attributes,
        unmapped=unmapped,
        raw_data=raw_event,
        processing_metadata=processing_metadata,
    )
