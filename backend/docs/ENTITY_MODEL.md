# SENTINEL Entity Model & Identity Resolution (`ENTITY_MODEL.md`)

## 1. Supported Entity Types

SENTINEL models all security nouns in a unified, workspace-isolated `entities` registry covering 10 initial types:

| Entity Type | Examples | Primary Canonical Scope |
|---|---|---|
| `user` | `m.kovalenko@corp.internal`, `CORP\\d.chen`, local `admin` | Workspace + Identity Namespace / UPN / UID |
| `host` | `WKSTN-LON-0419`, `DC-EU-02.corp.internal`, `i-09f8a12` | Workspace + Hardware/Sensor UID or FQDN |
| `ip` | `185.220.101.44`, `10.24.18.107` | Workspace + Normalized IP (v4/v6) + Network Scope |
| `domain` | `cdn-telemetry-sync.xyz` | Workspace + Lowercased FQDN |
| `file` | `powershell.exe` / payload binary | Workspace + SHA-256 (or Host + Path if hash absent) |
| `cloud_resource` | `arn:aws:iam::9042188201:role/ProdBreakGlassAdmin`, `s3://...` | Workspace + Cloud ARN / Resource URI |
| `application` | `Okta Workforce Identity`, `DocSync Helper (AppId)` | Workspace + Application/Client UID |
| `security_event` | `EVT-94821` | Workspace + Event UUID |
| `threat_indicator` | `IOC-701` | Workspace + Indicator Type + Normalized Value |
| `investigation` | `INV-2026-041` | Workspace + Case Number / UUID |

---

## 2. Identity Resolution Strategy (Option A: Canonical Key + `entity_identifiers` Registry)

### Core Principle
**Identical display names MUST NOT be assumed to represent the same real-world entity.**
For example, `admin` on `WKSTN-LON-0419` and `admin` on `bastion-stg-01` are distinct principals; two ephemeral containers named `web-01` in different clusters are distinct hosts.

### Schema Architecture
1. **`entities` Table:** Stores one canonical row per resolved real-world entity within a workspace, keyed by `(workspace_id, entity_type, canonical_key)`.
2. **`entity_identifiers` Table:** Stores every source-observed identifier pointing to an `entity_id`, with `namespace`, `identifier_type`, `identifier_value`, `source_system`, `confidence`, `first_seen_at`, `last_seen_at`, and `is_primary`.
   - Enforces `UNIQUE (workspace_id, entity_type, namespace, identifier_type, identifier_value)` so an unambiguous external identifier never maps silently to multiple entities.
3. **`entity_identity_history` Table:** Immutable audit trail recording why an entity was created, matched to an existing canonical entity, had a new identifier attached, kept separate due to ambiguity, or merged later.

---

## 3. Type-Aware & Namespace-Aware Matching Rules

### Tier 1 — Globally Unambiguous Identifiers (Safe Auto-Merge Within Workspace)
Entities from different data sources merge into the same canonical `entity_id` **only** when they share a globally unique identifier inside the same `workspace_id` and `entity_type`:
- **`user`:** `upn_email` (lowercased corporate UPN/email), `okta_user_id`, `entra_object_id`, `aws_iam_arn`, `ad_sid`.
- **`host`:** `edr_sensor_uid` (e.g., CrowdStrike `aid`), `cloud_instance_id`, `machine_guid`, `fqdn` (fully qualified domain name containing domain suffix).
- **`ip`:** Public IPv4/IPv6 in namespace `global_internet`; RFC1918/private IPs are **namespace-scoped** (`rfc1918:<vpc_or_site>` or `rfc1918:default`) so colliding `10.0.0.5` addresses across isolated networks can be distinguished.
- **`domain`:** Lowercased, trailing-dot-stripped FQDN in namespace `dns`.
- **`file`:** Cryptographic `sha256` in namespace `content_hash`.
- **`cloud_resource`:** Canonical ARN / Azure Resource ID / GCP full resource path (`cloud_arn` / `resource_uri`).
- **`application`:** `oauth_client_id`, `saml_entity_id`, `package_bundle_id`.
- **`security_event` / `threat_indicator` / `investigation`:** Canonical record ID (`event_id`, `indicator_key`, `case_number`).

### Tier 2 — Ambiguous / Local Identifiers (Never Auto-Merged Across Scopes)
When a log only provides an ambiguous or local identifier, SENTINEL **scopes the canonical key to its host/source namespace** and records an `ambiguity_kept_separate` event in `entity_identity_history` if another entity shares that display name:
- Bare local username (`root`, `admin`, `d.chen` without domain) -> `local_user:<host_or_source>:<username>` (namespace `local:<host_or_source>`).
- Unqualified short hostname (`web-01`, `localhost`) without sensor/instance UID -> `short_host:<source_system>:<hostname>`.
- File without cryptographic hash -> `file_path:<host_scope>:<normalized_path>`.

---

## 4. Merge History & Provenance Guarantees

Every resolution decision appends a row to `entity_identity_history`:
- `decision`: `created` | `matched_existing` | `identifier_added` | `ambiguity_kept_separate` | `merged`
- `entity_id`: Resulting canonical entity UUID.
- `superseded_entity_id`: Populated only when two previously separate entities are explicitly merged.
- `matched_identifier_type` & `matched_identifier_value`: Exact identifier that drove the decision.
- `source_system` & `supporting_event_id`: Provenance linking back to the ingested `SecurityEvent`.
- `reason`: Human-readable explanation of why the match occurred or why entities were kept separate.
