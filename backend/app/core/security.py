import json
from typing import Any

from .config import settings
from .errors import PayloadValidationError

SENSITIVE_KEY_MARKERS = (
    "password",
    "secret",
    "token",
    "authorization",
    "api_key",
    "apikey",
    "private_key",
    "credential",
)


def _measure_depth(value: Any, current: int = 1) -> int:
    if isinstance(value, dict):
        if not value:
            return current
        return max(_measure_depth(v, current + 1) for v in value.values())
    if isinstance(value, list):
        if not value:
            return current
        return max(_measure_depth(v, current + 1) for v in value)
    return current


def validate_untrusted_raw_event(raw_event: dict[str, Any]) -> str:
    """
    Validates untrusted raw event payloads before normalization.
    Returns serialized JSON string length check and protects against
    oversized or deeply nested JSON payloads.
    """
    if not isinstance(raw_event, dict) or len(raw_event) == 0:
        raise PayloadValidationError(
            "raw_event must be a non-empty JSON object.",
            details=[{"field": "raw_event", "reason": "Empty or invalid object"}],
        )

    depth = _measure_depth(raw_event)
    if depth > settings.max_raw_nesting_depth:
        raise PayloadValidationError(
            f"raw_event nesting depth ({depth}) exceeds maximum allowed ({settings.max_raw_nesting_depth}).",
            details=[{"field": "raw_event", "reason": "Excessive JSON nesting"}],
        )

    serialized = json.dumps(raw_event, sort_keys=True, separators=(",", ":"), default=str)
    if len(serialized.encode("utf-8")) > settings.max_raw_event_bytes:
        raise PayloadValidationError(
            f"raw_event exceeds maximum byte limit ({settings.max_raw_event_bytes} bytes).",
            details=[{"field": "raw_event", "reason": "Payload too large"}],
        )
    return serialized


def redact_sensitive_for_logs(payload: dict[str, Any]) -> dict[str, Any]:
    """Masks sensitive keys before emitting structured diagnostic logs."""
    sanitized: dict[str, Any] = {}
    for key, val in payload.items():
        lower_key = key.lower()
        if any(marker in lower_key for marker in SENSITIVE_KEY_MARKERS):
            sanitized[key] = "[REDACTED]"
        elif isinstance(val, dict):
            sanitized[key] = redact_sensitive_for_logs(val)
        else:
            sanitized[key] = val
    return sanitized
