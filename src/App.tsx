import { useEffect, useMemo, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { GlobalSearchModal } from './components/layout/GlobalSearchModal';
import { AdministrationPage } from './pages/AdministrationPage';
import { AnalyticsLabPage } from './pages/AnalyticsLabPage';
import { CommandCenterPage } from './pages/CommandCenterPage';
import { DataGatewayPage } from './pages/DataGatewayPage';
import { DetectionStudioPage } from './pages/DetectionStudioPage';
import { EventExplorerPage } from './pages/EventExplorerPage';
import { IntegrationHubPage } from './pages/IntegrationHubPage';
import { InvestigationStudioPage } from './pages/InvestigationStudioPage';
import { RelationshipExplorerPage } from './pages/RelationshipExplorerPage';
import { SettingsPage } from './pages/SettingsPage';
import { ThreatIntelligencePage } from './pages/ThreatIntelligencePage';
import { WorkspacePage } from './pages/WorkspacePage';
import { sentinelApi } from './services/sentinelApi';
import {
  DetectionRule,
  Investigation,
  PageId,
  SystemNotification,
  WorkspaceUser,
} from './types/sentinel';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('command-center');
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('all');
  const [timeMode, setTimeMode] = useState<'utc' | 'local'>('utc');
  const [searchOpen, setSearchOpen] = useState(false);

  // Cross-module deep-selection state
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [selectedIndicatorId, setSelectedIndicatorId] = useState<string | null>(null);

  // Prototype mutable state initialized from sentinelApi
  const [rules, setRules] = useState<DetectionRule[]>(() => sentinelApi.getDetectionRules().data);
  const [investigations, setInvestigations] = useState<Investigation[]>(
    () => sentinelApi.getInvestigations('all').data,
  );
  const [users, setUsers] = useState<WorkspaceUser[]>(() => sentinelApi.getWorkspaceUsers().data);
  const [notifications, setNotifications] = useState<SystemNotification[]>(
    () => sentinelApi.getNotifications().data,
  );

  // Static/reference datasets from sentinelApi
  const workspaces = useMemo(() => sentinelApi.getWorkspaces().data, []);
  const indicators = useMemo(() => sentinelApi.getThreatIndicators().data, []);
  const graphData = useMemo(() => sentinelApi.getGraphData().data, []);
  const integrations = useMemo(() => sentinelApi.getIntegrations().data, []);
  const auditEntries = useMemo(() => sentinelApi.getAuditLog().data, []);

  // Workspace-scoped slices
  const scopedEvents = useMemo(
    () => sentinelApi.getEvents(activeWorkspaceId).data,
    [activeWorkspaceId],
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
    }
    setActivePage(page);
  };

  const handleNotificationClick = (notif: SystemNotification) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n)),
    );
    if (notif.targetPage) {
      setActivePage(notif.targetPage);
    }
  };

  const handleResetPrototypeState = () => {
    setRules(sentinelApi.getDetectionRules().data);
    setInvestigations(sentinelApi.getInvestigations('all').data);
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
            initialSelectedEventId={selectedEventId}
            timeMode={timeMode}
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
            onNavigate={handleNavigate}
          />
        );
      case 'threat-intelligence':
        return (
          <ThreatIntelligencePage
            indicators={indicators}
            events={scopedEvents}
            initialSelectedIndicatorId={selectedIndicatorId}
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
        return <DataGatewayPage dataSources={scopedDataSources} />;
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
