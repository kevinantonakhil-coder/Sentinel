import { useEffect, useMemo, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { GlobalSearchModal } from './components/layout/GlobalSearchModal';
import { PAGE_METADATA } from './components/layout/navigationConfig';
import { AdministrationPage } from './pages/AdministrationPage';
import { AnalyticsLabPage } from './pages/AnalyticsLabPage';
import { CommandCenterPage } from './pages/CommandCenterPage';
import { DataGatewayPage } from './pages/DataGatewayPage';
import { DetectionStudioPage } from './pages/DetectionStudioPage';
import { EventExplorerPage } from './pages/EventExplorerPage';
import { IntegrationHubPage } from './pages/IntegrationHubPage';
import { IntelligenceEnginePage } from './pages/IntelligenceEnginePage';
import { InvestigationStudioPage } from './pages/InvestigationStudioPage';
import { RelationshipExplorerPage } from './pages/RelationshipExplorerPage';
import { SettingsPage } from './pages/SettingsPage';
import { ThreatIntelligencePage } from './pages/ThreatIntelligencePage';
import { WorkspacePage } from './pages/WorkspacePage';
import { sentinelApi } from './services/sentinelApi';
import {
  clearAllStoredState,
  loadStoredState,
  saveStoredState,
} from './services/storage';
import { CorrelationFinding, EnrichmentPipeline } from './types/intelligence';
import {
  DetectionRule,
  Investigation,
  PageId,
  SecurityEvent,
  SystemNotification,
  ThreatIndicator,
  WorkspaceUser,
} from './types/sentinel';

function parseHashRoute(): { page: PageId; entityId: string | null } {
  const raw = window.location.hash.replace(/^#\/?/, '');
  if (!raw) return { page: 'command-center', entityId: null };
  const [segPage, segEntity] = raw.split('/');
  if (segPage && segPage in PAGE_METADATA) {
    return {
      page: segPage as PageId,
      entityId: segEntity ? decodeURIComponent(segEntity) : null,
    };
  }
  return { page: 'command-center', entityId: null };
}

export default function App() {
  const initialRoute = parseHashRoute();

  const [activePage, setActivePage] = useState<PageId>(initialRoute.page);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(() =>
    loadStoredState('workspace', 'all'),
  );
  const [timeMode, setTimeMode] = useState<'utc' | 'local'>(() =>
    loadStoredState('time_mode', 'utc'),
  );
  const [searchOpen, setSearchOpen] = useState(false);

  // Cross-module deep-selection state
  const [selectedEventId, setSelectedEventId] = useState<string | null>(
    initialRoute.page === 'event-explorer' ? initialRoute.entityId : null,
  );
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(
    initialRoute.page === 'investigations' ? initialRoute.entityId : null,
  );
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(
    initialRoute.page === 'detection-studio' ? initialRoute.entityId : null,
  );
  const [selectedIndicatorId, setSelectedIndicatorId] = useState<string | null>(
    initialRoute.page === 'threat-intelligence' ? initialRoute.entityId : null,
  );

  // Persisted session state initialized from sentinelApi synthetic baselines
  const [events, setEvents] = useState<SecurityEvent[]>(() =>
    loadStoredState('events', sentinelApi.getEvents('all').data),
  );
  const [rules, setRules] = useState<DetectionRule[]>(() =>
    loadStoredState('rules', sentinelApi.getDetectionRules().data),
  );
  const [investigations, setInvestigations] = useState<Investigation[]>(() =>
    loadStoredState('investigations', sentinelApi.getInvestigations('all').data),
  );
  const [indicators, setIndicators] = useState<ThreatIndicator[]>(() =>
    loadStoredState('indicators', sentinelApi.getThreatIndicators().data),
  );
  const [pipelines, setPipelines] = useState<EnrichmentPipeline[]>(() =>
    loadStoredState('pipelines', sentinelApi.getPipelines().data),
  );
  const [users, setUsers] = useState<WorkspaceUser[]>(() =>
    loadStoredState('users', sentinelApi.getWorkspaceUsers().data),
  );
  const [notifications, setNotifications] = useState<SystemNotification[]>(() =>
    loadStoredState('notifications', sentinelApi.getNotifications().data),
  );

  // Sync changes to localStorage
  useEffect(() => saveStoredState('workspace', activeWorkspaceId), [activeWorkspaceId]);
  useEffect(() => saveStoredState('time_mode', timeMode), [timeMode]);
  useEffect(() => saveStoredState('events', events), [events]);
  useEffect(() => saveStoredState('rules', rules), [rules]);
  useEffect(() => saveStoredState('investigations', investigations), [investigations]);
  useEffect(() => saveStoredState('indicators', indicators), [indicators]);
  useEffect(() => saveStoredState('pipelines', pipelines), [pipelines]);
  useEffect(() => saveStoredState('users', users), [users]);
  useEffect(() => saveStoredState('notifications', notifications), [notifications]);

  // Listen to browser Back/Forward hash navigation
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setActivePage(parsed.page);
      if (parsed.entityId) {
        if (parsed.page === 'event-explorer') setSelectedEventId(parsed.entityId);
        if (parsed.page === 'investigations') setSelectedCaseId(parsed.entityId);
        if (parsed.page === 'detection-studio') setSelectedRuleId(parsed.entityId);
        if (parsed.page === 'threat-intelligence') setSelectedIndicatorId(parsed.entityId);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Static/reference datasets from sentinelApi
  const workspaces = useMemo(() => sentinelApi.getWorkspaces().data, []);
  const correlationScenarios = useMemo(
    () => sentinelApi.getCorrelationScenarios().data,
    [],
  );
  const graphData = useMemo(() => sentinelApi.getGraphData().data, []);
  const integrations = useMemo(() => sentinelApi.getIntegrations().data, []);
  const auditEntries = useMemo(() => sentinelApi.getAuditLog().data, []);

  // Workspace-scoped slices
  const scopedEvents = useMemo(
    () =>
      activeWorkspaceId === 'all'
        ? events
        : events.filter((e) => e.workspaceId === activeWorkspaceId),
    [events, activeWorkspaceId],
  );
  const scopedInvestigations = useMemo(
    () =>
      activeWorkspaceId === 'all'
        ? investigations
        : investigations.filter((i) => i.workspaceId === activeWorkspaceId),
    [investigations, activeWorkspaceId],
  );
  const scopedDataSources = useMemo(() => {
    const all = sentinelApi.getDataSources().data;
    return activeWorkspaceId === 'all'
      ? all
      : all.filter((d) => d.workspaceId === activeWorkspaceId);
  }, [activeWorkspaceId]);

  // Global keyboard shortcut (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleNavigate = (page: PageId, entityId?: string) => {
    if (entityId) {
      if (page === 'event-explorer') setSelectedEventId(entityId);
      if (page === 'investigations') setSelectedCaseId(entityId);
      if (page === 'detection-studio') setSelectedRuleId(entityId);
      if (page === 'threat-intelligence') setSelectedIndicatorId(entityId);
      window.location.hash = `#/${page}/${encodeURIComponent(entityId)}`;
    } else {
      window.location.hash = `#/${page}`;
    }
    setActivePage(page);
  };

  const handleNotificationClick = (notif: SystemNotification) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n)),
    );
    if (notif.targetPage) {
      handleNavigate(notif.targetPage);
    }
  };

  const handleEscalateEventToNewCase = (evt: SecurityEvent) => {
    const nextNum = 43 + investigations.length;
    const newCase: Investigation = {
      id: `INV-2026-0${nextNum}`,
      caseNumber: `CASE-0${nextNum}`,
      title: `${evt.action} on ${evt.target.host}`,
      summary: evt.summary,
      status: 'open',
      priority: evt.severity === 'critical' ? 'p1' : evt.severity === 'high' ? 'p2' : 'p3',
      severity: evt.severity,
      assignee: 'Elena Vance',
      workspaceId: evt.workspaceId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      affectedHosts: [evt.target.host],
      affectedUsers: [evt.actor.user],
      relatedEventIds: [evt.id],
      relatedIndicatorIds: evt.indicatorMatches,
      evidence: [
        {
          id: `EVD-${Date.now()}`,
          type: 'event',
          label: `${evt.action} (${evt.source})`,
          referenceId: evt.id,
          addedBy: 'Elena Vance',
          addedAt: new Date().toISOString(),
          notes: `Escalated directly from Event Explorer.`,
        },
      ],
      timeline: [
        {
          id: `TL-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: 'Elena Vance',
          action: `Investigation escalated from ${evt.id}`,
          detail: evt.summary,
          kind: 'detection',
        },
      ],
    };
    setInvestigations((prev) => [newCase, ...prev]);
    setEvents((prev) =>
      prev.map((e) => (e.id === evt.id ? { ...e, investigationId: newCase.id } : e)),
    );
    handleNavigate('investigations', newCase.id);
  };

  const handleAttachEventToCase = (evt: SecurityEvent, investigationId: string) => {
    setInvestigations((prev) =>
      prev.map((inv) => {
        if (inv.id !== investigationId) return inv;
        if (inv.relatedEventIds.includes(evt.id)) return inv;
        return {
          ...inv,
          updatedAt: new Date().toISOString(),
          relatedEventIds: [...inv.relatedEventIds, evt.id],
          affectedHosts: inv.affectedHosts.includes(evt.target.host)
            ? inv.affectedHosts
            : [...inv.affectedHosts, evt.target.host],
          affectedUsers: inv.affectedUsers.includes(evt.actor.user)
            ? inv.affectedUsers
            : [...inv.affectedUsers, evt.actor.user],
          evidence: [
            ...inv.evidence,
            {
              id: `EVD-${Date.now()}`,
              type: 'event',
              label: `${evt.action} (${evt.source})`,
              referenceId: evt.id,
              addedBy: 'Elena Vance',
              addedAt: new Date().toISOString(),
              notes: evt.summary,
            },
          ],
          timeline: [
            ...inv.timeline,
            {
              id: `TL-${Date.now()}`,
              timestamp: new Date().toISOString(),
              actor: 'Elena Vance',
              action: `Attached event ${evt.id}`,
              detail: `${evt.action} on ${evt.target.host}`,
              kind: 'enrichment',
            },
          ],
        };
      }),
    );
    setEvents((prev) =>
      prev.map((e) => (e.id === evt.id ? { ...e, investigationId } : e)),
    );
  };

  const handleEscalateFinding = (finding: CorrelationFinding) => {
    const nextNum = 43 + investigations.length;
    const newCase: Investigation = {
      id: `INV-2026-0${nextNum}`,
      caseNumber: `CASE-0${nextNum}`,
      title: finding.scenarioName,
      summary: finding.summary,
      status: 'open',
      priority: finding.severity === 'critical' ? 'p1' : 'p2',
      severity: finding.severity,
      assignee: 'Elena Vance',
      workspaceId: activeWorkspaceId === 'all' ? 'ws-global-soc' : activeWorkspaceId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      affectedHosts: finding.sharedHosts,
      affectedUsers: finding.sharedActors,
      relatedEventIds: finding.matchedEventIds,
      relatedIndicatorIds: finding.matchedIndicatorIds,
      evidence: finding.matchedEventIds.slice(0, 4).map((evtId, idx) => ({
        id: `EVD-${Date.now()}-${idx}`,
        type: 'event',
        label: `Correlated Telemetry Event`,
        referenceId: evtId,
        addedBy: 'Intelligence Engine',
        addedAt: new Date().toISOString(),
        notes: `Linked via correlation scenario ${finding.scenarioId}.`,
      })),
      timeline: [
        {
          id: `TL-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: 'Intelligence Engine',
          action: `Correlated chain escalated (${finding.scenarioId})`,
          detail: finding.summary,
          kind: 'detection',
        },
      ],
    };
    setInvestigations((prev) => [newCase, ...prev]);
    handleNavigate('investigations', newCase.id);
  };

  const handleResetPrototypeState = () => {
    clearAllStoredState();
    setEvents(sentinelApi.getEvents('all').data);
    setRules(sentinelApi.getDetectionRules().data);
    setInvestigations(sentinelApi.getInvestigations('all').data);
    setIndicators(sentinelApi.getThreatIndicators().data);
    setPipelines(sentinelApi.getPipelines().data);
    setUsers(sentinelApi.getWorkspaceUsers().data);
    setNotifications(sentinelApi.getNotifications().data);
    setActiveWorkspaceId('all');
    setTimeMode('utc');
  };

  const renderPage = () => {
    switch (activePage) {
      case 'command-center':
        return (
          <CommandCenterPage
            events={scopedEvents}
            investigations={scopedInvestigations}
            dataSources={scopedDataSources}
            notifications={notifications}
            timeMode={timeMode}
            onNavigate={handleNavigate}
          />
        );
      case 'event-explorer':
        return (
          <EventExplorerPage
            events={scopedEvents}
            investigations={scopedInvestigations}
            initialSelectedEventId={selectedEventId}
            timeMode={timeMode}
            onEscalateEventToNewCase={handleEscalateEventToNewCase}
            onAttachEventToCase={handleAttachEventToCase}
            onNavigate={handleNavigate}
          />
        );
      case 'investigations':
        return (
          <InvestigationStudioPage
            investigations={scopedInvestigations}
            initialSelectedCaseId={selectedCaseId}
            timeMode={timeMode}
            onUpdateInvestigation={(updated) =>
              setInvestigations((prev) =>
                prev.map((c) => (c.id === updated.id ? updated : c)),
              )
            }
            onCreateInvestigation={(created) =>
              setInvestigations((prev) => [created, ...prev])
            }
            onNavigate={handleNavigate}
          />
        );
      case 'intelligence-engine':
        return (
          <IntelligenceEnginePage
            pipelines={pipelines}
            scenarios={correlationScenarios}
            events={scopedEvents}
            indicators={indicators}
            onTogglePipeline={(id) =>
              setPipelines((prev) =>
                prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)),
              )
            }
            onEscalateFinding={handleEscalateFinding}
            onNavigate={handleNavigate}
          />
        );
      case 'detection-studio':
        return (
          <DetectionStudioPage
            rules={rules}
            events={scopedEvents}
            initialSelectedRuleId={selectedRuleId}
            onUpdateRule={(updated) =>
              setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
            }
            onCreateRule={(created) => setRules((prev) => [created, ...prev])}
            onNavigate={handleNavigate}
          />
        );
      case 'threat-intelligence':
        return (
          <ThreatIntelligencePage
            indicators={indicators}
            events={scopedEvents}
            initialSelectedIndicatorId={selectedIndicatorId}
            onAddIndicator={(created) => setIndicators((prev) => [created, ...prev])}
            onNavigate={handleNavigate}
          />
        );
      case 'relationship-explorer':
        return (
          <RelationshipExplorerPage
            nodes={graphData.nodes}
            edges={graphData.edges}
          />
        );
      case 'analytics-lab':
        return (
          <AnalyticsLabPage
            events={scopedEvents}
            investigations={scopedInvestigations}
          />
        );
      case 'data-gateway':
        return (
          <DataGatewayPage
            dataSources={scopedDataSources}
            activeWorkspaceId={activeWorkspaceId}
            indicators={indicators}
            onIngestEvents={(newEvents) =>
              setEvents((prev) => [...newEvents, ...prev])
            }
            onNavigate={handleNavigate}
          />
        );
      case 'integration-hub':
        return <IntegrationHubPage integrations={integrations} />;
      case 'workspace':
        return (
          <WorkspacePage
            workspaces={workspaces}
            activeWorkspaceId={activeWorkspaceId}
            onSelectWorkspace={setActiveWorkspaceId}
            users={users}
            onAddUser={(newUser) => setUsers((prev) => [...prev, newUser])}
          />
        );
      case 'administration':
        return (
          <AdministrationPage auditEntries={auditEntries} timeMode={timeMode} />
        );
      case 'settings':
        return (
          <SettingsPage
            timeMode={timeMode}
            onChangeTimeMode={setTimeMode}
            onResetPrototypeState={handleResetPrototypeState}
          />
        );
    }
  };

  return (
    <>
      <AppShell
        activePage={activePage}
        onNavigate={(page) => handleNavigate(page)}
        onOpenSearch={() => setSearchOpen(true)}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        onSelectWorkspace={setActiveWorkspaceId}
        notifications={notifications}
        onMarkAllNotificationsRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onNotificationClick={handleNotificationClick}
      >
        {renderPage()}
      </AppShell>

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        events={scopedEvents}
        investigations={scopedInvestigations}
        rules={rules}
        indicators={indicators}
        onJump={handleNavigate}
      />
    </>
  );
}
