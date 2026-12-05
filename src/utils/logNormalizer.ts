import {
  EventCategory,
  EventOutcome,
  SecurityEvent,
  Severity,
  ThreatIndicator,
} from '../types/sentinel';

const VALID_SEVERITIES = new Set<Severity>(['critical', 'high', 'medium', 'low', 'info']);
const VALID_CATEGORIES = new Set<EventCategory>([
  'Authentication',
  'Network',
  'Endpoint',
  'Cloud IAM',
  'Data Access',
  'DNS',
]);
const VALID_OUTCOMES = new Set<EventOutcome>(['success', 'failure', 'blocked', 'observed']);

function pickString(obj: Record<string, unknown>, keys: string[], fallback: string): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) return val.trim();
  }
  return fallback;
}

function normalizeSeverity(raw: string): Severity {
  const low = raw.toLowerCase();
  if (VALID_SEVERITIES.has(low as Severity)) return low as Severity;
  if (low === 'crit' || low === 'error' || low === 'p1') return 'critical';
  if (low === 'warn' || low === 'warning' || low === 'p2') return 'medium';
  return 'info';
}

function normalizeCategory(raw: string): EventCategory {
  for (const cat of VALID_CATEGORIES) {
    if (cat.toLowerCase() === raw.toLowerCase()) return cat;
  }
  const low = raw.toLowerCase();
  if (low.includes('auth') || low.includes('login') || low.includes('sso')) return 'Authentication';
  if (low.includes('iam') || low.includes('cloud') || low.includes('sts')) return 'Cloud IAM';
  if (low.includes('dns')) return 'DNS';
  if (low.includes('data') || low.includes('s3') || low.includes('storage')) return 'Data Access';
  if (low.includes('end') || low.includes('proc') || low.includes('edr')) return 'Endpoint';
  return 'Network';
}

function normalizeOutcome(raw: string): EventOutcome {
  const low = raw.toLowerCase();
  if (VALID_OUTCOMES.has(low as EventOutcome)) return low as EventOutcome;
  if (low.includes('deny') || low.includes('drop')) return 'blocked';
  if (low.includes('fail') || low.includes('err')) return 'failure';
  if (low.includes('allow') || low.includes('ok')) return 'success';
  return 'observed';
}

function parseCsvRows(text: string): Record<string, unknown>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  return lines.slice(1).map((line) => {
    const values = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
    const row: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      row[h] = values[i] ?? '';
    });
    return row;
  });
}

export function parseRawLogRecords(filename: string, text: string): Record<string, unknown>[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.csv')) {
    return parseCsvRows(text);
  }
  if (lower.endsWith('.ndjson') || lower.endsWith('.log')) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const records: Record<string, unknown>[] = [];
    for (const line of lines) {
      try {
        const parsed = JSON.parse(line);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          records.push(parsed as Record<string, unknown>);
        }
      } catch {
        records.push({ message: line, source: filename });
      }
    }
    return records;
  }

  const parsed = JSON.parse(text);
  if (Array.isArray(parsed)) {
    return parsed.filter((item) => item && typeof item === 'object') as Record<string, unknown>[];
  }
  if (parsed && typeof parsed === 'object') {
    return [parsed as Record<string, unknown>];
  }
  return [];
}

export function normalizeLogRecordsToEvents(
  records: Record<string, unknown>[],
  sourceLabel: string,
  workspaceId: string,
  indicators: ThreatIndicator[],
): SecurityEvent[] {
  const baseId = Math.floor(10000 + Math.random() * 80000);
  const targetWorkspace = workspaceId === 'all' ? 'ws-global-soc' : workspaceId;

  return records.slice(0, 100).map((rec, idx) => {
    const timestamp = pickString(
      rec,
      ['timestamp', 'eventTime', 'time', '@timestamp', 'ts'],
      new Date().toISOString(),
    );
    const severity = normalizeSeverity(pickString(rec, ['severity', 'level', 'priority'], 'medium'));
    const category = normalizeCategory(pickString(rec, ['category', 'eventCategory', 'type'], 'Network'));
    const action = pickString(rec, ['action', 'eventName', 'event', 'activity'], 'IngestedLogEvent');
    const source = pickString(rec, ['source', 'eventSource', 'collector'], sourceLabel);
    const user = pickString(rec, ['user', 'actor', 'username', 'principal', 'userName'], 'unknown');
    const sourceIp = pickString(rec, ['sourceIp', 'src_ip', 'sourceIPAddress', 'ip', 'src'], '0.0.0.0');
    const host = pickString(rec, ['host', 'hostname', 'computerName', 'destination', 'dst'], 'ingested-host');
    const resource = pickString(rec, ['resource', 'target', 'path', 'uri', 'query'], action);
    const summary = pickString(
      rec,
      ['summary', 'message', 'description', 'detail'],
      `Normalized ${action} event imported from ${sourceLabel}`,
    );
    const outcome = normalizeOutcome(pickString(rec, ['outcome', 'result', 'status'], 'observed'));

    const serialized = JSON.stringify(rec).toLowerCase();
    const matchedIocs = indicators
      .filter((ioc) => serialized.includes(ioc.value.toLowerCase()))
      .map((ioc) => ioc.id);

    const normalizedFields: Record<string, string | number | boolean> = {
      event_schema: 'ocsf.ingested.v1',
      ingested_via: 'data_gateway_client',
    };
    for (const [k, v] of Object.entries(rec).slice(0, 6)) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        normalizedFields[k] = v;
      }
    }

    return {
      id: `EVT-ING-${baseId + idx}`,
      timestamp: Number.isNaN(new Date(timestamp).getTime()) ? new Date().toISOString() : timestamp,
      workspaceId: targetWorkspace,
      severity: matchedIocs.length > 0 && severity === 'info' ? 'high' : severity,
      category,
      source,
      action,
      summary,
      actor: {
        user,
        role: pickString(rec, ['role'], 'ImportedPrincipal'),
        sourceIp,
        geo: pickString(rec, ['geo', 'country', 'city'], 'Imported / Unresolved'),
      },
      target: {
        host,
        resource,
      },
      outcome,
      indicatorMatches: matchedIocs,
      normalizedFields,
      rawPayload: rec,
    };
  });
}

export const SAMPLE_INGESTION_BATCH = [
  {
    timestamp: '2026-12-05T00:41:12Z',
    severity: 'critical',
    category: 'Authentication',
    source: 'okta-import',
    action: 'SuspiciousTokenRefresh',
    user: 'm.kovalenko@corp.internal',
    sourceIp: '185.220.101.44',
    host: 'sso.corp.internal',
    resource: 'OAuth2 Refresh Token',
    outcome: 'success',
    summary: 'Refresh token replayed from Tor exit 185.220.101.44 after session revocation check',
  },
  {
    timestamp: '2026-12-05T00:42:05Z',
    severity: 'high',
    category: 'DNS',
    source: 'zeek-import',
    action: 'DNSQueryExternalC2',
    user: 'd.chen@corp.internal',
    sourceIp: '10.24.18.107',
    host: 'WKSTN-LON-0419',
    resource: 'v2.node88.cdn-telemetry-sync.xyz',
    outcome: 'observed',
    summary: 'Follow-up TXT beacon resolution to cdn-telemetry-sync.xyz from quarantined subnet',
  },
  {
    timestamp: '2026-12-05T00:43:30Z',
    severity: 'medium',
    category: 'Cloud IAM',
    source: 'aws-cloudtrail-import',
    action: 'CreateAccessKey',
    user: 'svc-etl-prod',
    sourceIp: '185.220.101.44',
    host: 'iam.us-east-1.amazonaws.com',
    resource: 'AKIA4EXAMPLE9912',
    outcome: 'success',
    summary: 'Long-lived IAM access key generated under BreakGlass session',
  },
];
