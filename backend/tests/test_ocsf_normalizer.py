import pytest

from app.core.errors import PayloadValidationError
from app.normalizers.ocsf import normalize_raw_event_to_ocsf


def test_normalize_cloudtrail_api_event_preserves_unmapped_and_raw() -> None:
    raw = {
        "eventID": "ct-9901",
        "eventTime": "2026-12-04T19:42:18Z",
        "eventName": "AssumeRole",
        "sourceIPAddress": "185.220.101.44",
        "awsRegion": "eu-central-1",
        "severity": "high",
        "userIdentity": {
            "arn": "arn:aws:sts::9042188201:assumed-role/Platform/m.kovalenko",
            "email": "m.kovalenko@corp.internal",
            "type": "AssumedRole",
        },
        "requestParameters": {
            "roleArn": "arn:aws:iam::9042188201:role/ProdBreakGlassAdmin",
        },
        "vendorCustomTag": "keep-me-safely",
        "nestedVendorExtra": {"trace": 42},
    }

    norm = normalize_raw_event_to_ocsf(raw, source_system="aws-cloudtrail", source_category="Cloud IAM")

    assert norm.category_uid == 6
    assert norm.class_uid == 6003
    assert norm.activity_id == 1
    assert norm.type_uid == 600301
    assert norm.severity_id == 4
    assert norm.actor["user"]["email_addr"] == "m.kovalenko@corp.internal"
    assert norm.src_endpoint["ip"] == "185.220.101.44"
    assert norm.cloud["region"] == "eu-central-1"
    assert norm.unmapped["vendorCustomTag"] == "keep-me-safely"
    assert norm.unmapped["nestedVendorExtra"] == {"trace": 42}
    assert norm.raw_data == raw
    assert any(obs["value"] == "185.220.101.44" for obs in norm.observables)


def test_normalize_authentication_and_dns_and_process_classes() -> None:
    auth_norm = normalize_raw_event_to_ocsf(
        {
            "timestamp": "2026-12-04T18:00:00Z",
            "action": "UserLogin",
            "userName": "alice@corp.internal",
            "sourceIp": "198.51.100.12",
            "outcome": "failure",
        },
        source_system="okta-system-log",
    )
    assert auth_norm.category_uid == 3
    assert auth_norm.class_uid == 3002
    assert auth_norm.type_uid == 300201
    assert auth_norm.status_id == 2

    dns_norm = normalize_raw_event_to_ocsf(
        {
            "ts": 1764870000,
            "query": "c2.example-bad.invalid",
            "qtype_name": "A",
            "id.orig_h": "10.20.4.15",
        },
        source_system="zeek-dns",
    )
    assert dns_norm.category_uid == 4
    assert dns_norm.class_uid == 4003
    assert dns_norm.type_uid == 400301

    proc_norm = normalize_raw_event_to_ocsf(
        {
            "timestamp": "2026-12-04T18:10:00Z",
            "computerName": "FIN-WKSTN-04",
            "imageFileName": "powershell.exe",
            "sha256": "a" * 64,
            "severity": "critical",
        },
        source_system="crowdstrike-fdr",
    )
    assert proc_norm.category_uid == 1
    assert proc_norm.class_uid == 1007
    assert proc_norm.severity_id == 5


def test_reject_missing_or_malformed_timestamp_and_unsafe_payloads() -> None:
    with pytest.raises(PayloadValidationError):
        normalize_raw_event_to_ocsf({"eventName": "NoTimestamp"}, source_system="aws-cloudtrail")

    with pytest.raises(PayloadValidationError):
        normalize_raw_event_to_ocsf({"timestamp": "not-a-date"}, source_system="aws-cloudtrail")

    with pytest.raises(PayloadValidationError):
        normalize_raw_event_to_ocsf({}, source_system="aws-cloudtrail")

    deep: dict = {"timestamp": "2026-12-04T18:00:00Z"}
    cursor = deep
    for _ in range(20):
        cursor["nested"] = {}
        cursor = cursor["nested"]
    with pytest.raises(PayloadValidationError):
        normalize_raw_event_to_ocsf(deep, source_system="aws-cloudtrail")
