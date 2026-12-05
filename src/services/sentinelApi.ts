import { SYNTHETIC_EVENTS } from '../data/events';
import { SYNTHETIC_GRAPH_EDGES, SYNTHETIC_GRAPH_NODES } from '../data/graph';
import { SYNTHETIC_INDICATORS } from '../data/indicators';
import {
  SYNTHETIC_CORRELATION_SCENARIOS,
  SYNTHETIC_PIPELINES,
} from '../data/intelligence';
import { SYNTHETIC_INVESTIGATIONS } from '../data/investigations';
import {
  SYNTHETIC_AUDIT_LOG,
  SYNTHETIC_DATA_SOURCES,
  SYNTHETIC_INTEGRATIONS,
  SYNTHETIC_NOTIFICATIONS,
  SYNTHETIC_USERS,
  SYNTHETIC_WORKSPACES,
} from '../data/platform';
import { SYNTHETIC_RULES } from '../data/rules';
import { ApiEnvelope, SecurityEvent } from '../types/sentinel';

function wrapEnvelope<T>(data: T, total: number): ApiEnvelope<T> {
  return {
    data,
    meta: {
      mode: 'synthetic_prototype',
      timestamp: new Date().toISOString(),
      total,
    },
  };
}

/**
 * Frontend service abstraction designed to mirror future FastAPI endpoints
 * (e.g. GET /api/v1/events, GET /api/v1/investigations).
 * Currently returns curated local demonstration datasets with zero backend dependency.
 */
export const sentinelApi = {
  getEvents(workspaceId?: string): ApiEnvelope<SecurityEvent[]> {
    const filtered =
      workspaceId && workspaceId !== 'all'
        ? SYNTHETIC_EVENTS.filter((e) => e.workspaceId === workspaceId)
        : SYNTHETIC_EVENTS;
    return wrapEnvelope(filtered, filtered.length);
  },

  getInvestigations(workspaceId?: string) {
    const filtered =
      workspaceId && workspaceId !== 'all'
        ? SYNTHETIC_INVESTIGATIONS.filter((inv) => inv.workspaceId === workspaceId)
        : SYNTHETIC_INVESTIGATIONS;
    return wrapEnvelope(filtered, filtered.length);
  },

  getDetectionRules() {
    return wrapEnvelope(SYNTHETIC_RULES, SYNTHETIC_RULES.length);
  },

  getThreatIndicators() {
    return wrapEnvelope(SYNTHETIC_INDICATORS, SYNTHETIC_INDICATORS.length);
  },

  getGraphData() {
    return wrapEnvelope(
      { nodes: SYNTHETIC_GRAPH_NODES, edges: SYNTHETIC_GRAPH_EDGES },
      SYNTHETIC_GRAPH_NODES.length,
    );
  },

  getWorkspaces() {
    return wrapEnvelope(SYNTHETIC_WORKSPACES, SYNTHETIC_WORKSPACES.length);
  },

  getDataSources() {
    return wrapEnvelope(SYNTHETIC_DATA_SOURCES, SYNTHETIC_DATA_SOURCES.length);
  },

  getIntegrations() {
    return wrapEnvelope(SYNTHETIC_INTEGRATIONS, SYNTHETIC_INTEGRATIONS.length);
  },

  getWorkspaceUsers() {
    return wrapEnvelope(SYNTHETIC_USERS, SYNTHETIC_USERS.length);
  },

  getAuditLog() {
    return wrapEnvelope(SYNTHETIC_AUDIT_LOG, SYNTHETIC_AUDIT_LOG.length);
  },

  getNotifications() {
    return wrapEnvelope(SYNTHETIC_NOTIFICATIONS, SYNTHETIC_NOTIFICATIONS.length);
  },

  getPipelines() {
    return wrapEnvelope(SYNTHETIC_PIPELINES, SYNTHETIC_PIPELINES.length);
  },

  getCorrelationScenarios() {
    return wrapEnvelope(SYNTHETIC_CORRELATION_SCENARIOS, SYNTHETIC_CORRELATION_SCENARIOS.length);
  },
};
