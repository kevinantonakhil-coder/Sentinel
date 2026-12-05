export type PageId =
  | 'command-center'
  | 'event-explorer'
  | 'investigations'
  | 'intelligence-engine'
  | 'detection-studio'
  | 'threat-intelligence'
  | 'relationship-explorer'
  | 'analytics-lab'
  | 'data-gateway'
  | 'integration-hub'
  | 'workspace'
  | 'administration'
  | 'settings';

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type EventCategory =
  | 'Authentication'
  | 'Network'
  | 'Endpoint'
  | 'Cloud IAM'
  | 'Data Access'
  | 'DNS';

export type EventOutcome = 'success' | 'failure' | 'blocked' | 'observed';

export interface SecurityEvent {
  id: string;
  timestamp: string;
  workspaceId: string;
  severity: Severity;
  category: EventCategory;
  source: string;
  action: string;
  summary: string;
  actor: {
    user: string;
    role: string;
    sourceIp: string;
    geo: string;
  };
  target: {
    host: string;
    resource: string;
    destinationIp?: string;
    port?: number;
  };
  outcome: EventOutcome;
  ruleId?: string;
  investigationId?: string;
  indicatorMatches: string[];
  normalizedFields: Record<string, string | number | boolean>;
  rawPayload: Record<string, unknown>;
}

export type RuleStatus = 'active' | 'testing' | 'disabled';

export interface DetectionRule {
  id: string;
  name: string;
  description: string;
  severity: Severity;
  status: RuleStatus;
  category: EventCategory;
  mitreTechnique: string;
  author: string;
  updatedAt: string;
  hitCount24h: number;
  falsePositiveRate: string;
  queryLogic: string;
  conditions: {
    field: string;
    operator: 'equals' | 'contains' | 'in' | 'greater_than';
    value: string;
  }[];
  threshold: string;
  windowMinutes: number;
}

export type InvestigationStatus = 'open' | 'in_progress' | 'contained' | 'closed';
export type InvestigationPriority = 'p1' | 'p2' | 'p3' | 'p4';

export interface EvidenceItem {
  id: string;
  type: 'event' | 'indicator' | 'artifact' | 'host_snapshot';
  label: string;
  referenceId: string;
  addedBy: string;
  addedAt: string;
  notes: string;
  hash?: string;
}

export interface TimelineEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
  kind: 'detection' | 'analyst_note' | 'containment' | 'enrichment';
}

export interface Investigation {
  id: string;
  caseNumber: string;
  title: string;
  summary: string;
  status: InvestigationStatus;
  priority: InvestigationPriority;
  severity: Severity;
  assignee: string;
  workspaceId: string;
  createdAt: string;
  updatedAt: string;
  affectedHosts: string[];
  affectedUsers: string[];
  relatedEventIds: string[];
  relatedIndicatorIds: string[];
  evidence: EvidenceItem[];
  timeline: TimelineEntry[];
}

export type IndicatorType = 'ip' | 'domain' | 'sha256' | 'url' | 'user_agent';
export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface ThreatIndicator {
  id: string;
  value: string;
  type: IndicatorType;
  severity: Severity;
  confidence: ConfidenceLevel;
  threatActor: string;
  campaign: string;
  sourceFeed: string;
  firstSeen: string;
  lastSeen: string;
  tags: string[];
  description: string;
  relatedEventIds: string[];
  tlp: 'TLP:RED' | 'TLP:AMBER' | 'TLP:GREEN' | 'TLP:CLEAR';
}

export type EntityType = 'user' | 'host' | 'ip' | 'indicator' | 'event' | 'resource';

export interface GraphNode {
  id: string;
  label: string;
  type: EntityType;
  severity: Severity;
  subtitle: string;
  attributes: Record<string, string>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  timestamp: string;
  weight: number;
}

export type ConnectionState = 'connected_demo' | 'mock_only' | 'disconnected' | 'degraded';

export interface DataSource {
  id: string;
  name: string;
  vendor: string;
  protocol: string;
  eventsPerMin: number;
  lastEventAt: string;
  status: 'healthy' | 'lagging' | 'paused';
  workspaceId: string;
}

export interface IntegrationItem {
  id: string;
  name: string;
  category: 'SIEM & Logs' | 'Cloud & IAM' | 'EDR & Endpoint' | 'Threat Feeds' | 'Ticketing';
  description: string;
  connectionState: ConnectionState;
  modeLabel: string;
  lastSync: string | null;
  capabilities: string[];
}

export interface Workspace {
  id: string;
  name: string;
  region: string;
  tier: string;
  retentionDays: number;
  activeAnalysts: number;
}

export interface WorkspaceUser {
  id: string;
  name: string;
  email: string;
  role: 'Security Admin' | 'Lead Analyst' | 'SOC Analyst' | 'Detection Engineer' | 'Read-Only Auditor';
  status: 'active' | 'invited' | 'suspended';
  lastActive: string;
  mfaEnabled: boolean;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  outcome: 'allowed' | 'denied';
  sourceIp: string;
}

export interface SystemNotification {
  id: string;
  title: string;
  detail: string;
  severity: Severity;
  timestamp: string;
  read: boolean;
  targetPage?: PageId;
}

export interface ApiEnvelope<T> {
  data: T;
  meta: {
    mode: 'synthetic_prototype';
    timestamp: string;
    total: number;
  };
}
