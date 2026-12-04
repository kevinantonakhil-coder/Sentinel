import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Search, X } from 'lucide-react';
import { EventCategory, PageId, SecurityEvent, Severity } from '../types/sentinel';
import { formatTimestamp, formatTimeShort } from '../utils/formatters';
import { DataPanel } from '../components/ui/DataPanel';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { SeverityMarker } from '../components/ui/SeverityMarker';
import { SkeletonRows } from '../components/ui/SkeletonRows';

interface EventExplorerPageProps {
  events: SecurityEvent[];
  initialSelectedEventId?: string | null;
  timeMode: 'utc' | 'local';
  onNavigate: (page: PageId, entityId?: string) => void;
}

const SEVERITIES: Array<Severity | 'all'> = ['all', 'critical', 'high', 'medium', 'low', 'info'];
const CATEGORIES: Array<EventCategory | 'all'> = [
  'all',
  'Cloud IAM',
  'Data Access',
  'Endpoint',
  'Authentication',
  'DNS',
  'Network',
];

export function EventExplorerPage({
  events,
  initialSelectedEventId,
  timeMode,
  onNavigate,
}: EventExplorerPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<Severity | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<EventCategory | 'all'>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [timeWindow, setTimeWindow] = useState<'1h' | '6h' | '24h' | 'all'>('24h');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(
    initialSelectedEventId ?? events[0]?.id ?? null,
  );
  const [detailTab, setDetailTab] = useState<'structured' | 'raw'>('structured');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [simulatingLoad, setSimulatingLoad] = useState(false);

  useEffect(() => {
    if (initialSelectedEventId) {
      setSelectedEventId(initialSelectedEventId);
    }
  }, [initialSelectedEventId]);

  const sources = useMemo(
    () => ['all', ...Array.from(new Set(events.map((e) => e.source)))],
    [events],
  );

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const referenceLatest = new Date('2026-12-04T19:45:00Z').getTime();
    const windowMs =
      timeWindow === '1h'
        ? 3600_000
        : timeWindow === '6h'
          ? 6 * 3600_000
          : timeWindow === '24h'
            ? 24 * 3600_000
            : Infinity;

    return events.filter((evt) => {
      if (severityFilter !== 'all' && evt.severity !== severityFilter) return false;
      if (categoryFilter !== 'all' && evt.category !== categoryFilter) return false;
      if (sourceFilter !== 'all' && evt.source !== sourceFilter) return false;
      if (windowMs !== Infinity) {
        const diff = referenceLatest - new Date(evt.timestamp).getTime();
        if (diff > windowMs) return false;
      }
      if (q) {
        const hay = `${evt.id} ${evt.action} ${evt.summary} ${evt.actor.user} ${evt.actor.sourceIp} ${evt.target.host} ${evt.target.resource}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, searchQuery, severityFilter, categoryFilter, sourceFilter, timeWindow]);

  const selectedEvent = useMemo(
    () =>
      filteredEvents.find((e) => e.id === selectedEventId) ??
      events.find((e) => e.id === selectedEventId) ??
      null,
    [filteredEvents, events, selectedEventId],
  );

  const resetFilters = () => {
    setSearchQuery('');
    setSeverityFilter('all');
    setCategoryFilter('all');
    setSourceFilter('all');
    setTimeWindow('all');
  };

  const handleCopyRaw = async (evt: SecurityEvent) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(evt.rawPayload, null, 2));
      setCopiedId(evt.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard blocked in sandbox; silently ignore
    }
  };

  const triggerPrototypeRefresh = () => {
    setSimulatingLoad(true);
    setTimeout(() => setSimulatingLoad(false), 380);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Event Explorer"
        subtitle="Search, filter, and inspect normalized OCSF security telemetry alongside raw collector payloads."
        actions={
          <button
            type="button"
            onClick={triggerPrototypeRefresh}
            className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#11151E] border border-[#252F42] text-slate-200 hover:bg-[#182030] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Refresh Query (Demo)
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="bg-[#11151E] border border-[#1E2636] rounded-md p-3 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by event ID, user, source IP, host, or action..."
            className="w-full h-8 pl-9 pr-8 bg-[#0B0E14] border border-[#1E2636] rounded text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search query"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as Severity | 'all')}
            className="h-8 px-2.5 bg-[#0B0E14] border border-[#1E2636] rounded text-xs text-slate-200 focus:outline-none focus:border-sky-500/60 cursor-pointer"
          >
            {SEVERITIES.map((sev) => (
              <option key={sev} value={sev}>
                {sev === 'all' ? 'All Severities' : `Severity: ${sev}`}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as EventCategory | 'all')}
            className="h-8 px-2.5 bg-[#0B0E14] border border-[#1E2636] rounded text-xs text-slate-200 focus:outline-none focus:border-sky-500/60 cursor-pointer"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'All Categories' : cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="h-8 px-2.5 bg-[#0B0E14] border border-[#1E2636] rounded text-xs text-slate-200 focus:outline-none focus:border-sky-500/60 cursor-pointer"
          >
            {sources.map((src) => (
              <option key={src} value={src}>
                {src === 'all' ? 'All Sources' : src}
              </option>
            ))}
          </select>

          <div className="flex items-center bg-[#0B0E14] border border-[#1E2636] rounded p-0.5">
            {(['1h', '6h', '24h', 'all'] as const).map((tw) => (
              <button
                key={tw}
                type="button"
                onClick={() => setTimeWindow(tw)}
                className={`px-2 py-1 text-[11px] font-mono rounded transition-colors cursor-pointer ${
                  timeWindow === tw
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tw === 'all' ? 'All' : tw}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Table + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <DataPanel
          title="Normalized Event Stream"
          subtitle={`${filteredEvents.length} matching records`}
          className={selectedEvent ? 'xl:col-span-7' : 'xl:col-span-12'}
          noPadding
        >
          {simulatingLoad ? (
            <SkeletonRows rows={7} columns={5} />
          ) : filteredEvents.length === 0 ? (
            <EmptyState
              title="No matching security events"
              description="Adjust your severity, category, source, or time range filters to inspect available demonstration telemetry."
              actionLabel="Reset All Filters"
              onAction={resetFilters}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1E2636] text-[11px] font-medium text-slate-400">
                    <th className="py-2.5 px-4">Severity</th>
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Action & Source</th>
                    <th className="py-2.5 px-3">Actor</th>
                    <th className="py-2.5 px-4">Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2636] text-xs">
                  {filteredEvents.map((evt) => {
                    const active = evt.id === selectedEvent?.id;
                    return (
                      <tr
                        key={evt.id}
                        onClick={() => setSelectedEventId(evt.id)}
                        className={`cursor-pointer transition-colors ${
                          active ? 'bg-sky-500/10' : 'hover:bg-[#161C28]'
                        }`}
                      >
                        <td className="py-2.5 px-4">
                          <SeverityMarker severity={evt.severity} />
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                          {formatTimeShort(evt.timestamp, timeMode)}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-200">{evt.action}</div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {evt.id} · {evt.source}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-slate-300 truncate max-w-[150px]">{evt.actor.user}</div>
                          <div className="text-[11px] font-mono text-slate-500">{evt.actor.sourceIp}</div>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-slate-300 truncate max-w-[170px]">
                          {evt.target.host}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </DataPanel>

        {selectedEvent && (
          <DataPanel
            title={`${selectedEvent.id} — ${selectedEvent.action}`}
            subtitle={formatTimestamp(selectedEvent.timestamp, timeMode)}
            headerAction={
              <button
                type="button"
                onClick={() => setSelectedEventId(null)}
                aria-label="Close event inspector"
                className="p-1 text-slate-400 hover:text-slate-200 rounded hover:bg-[#1A2233] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            }
            className="xl:col-span-5"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1E2636]">
                <div className="flex items-center gap-3">
                  <SeverityMarker severity={selectedEvent.severity} />
                  <span className="text-xs text-slate-400">
                    {selectedEvent.category} · Outcome: <span className="text-slate-200">{selectedEvent.outcome}</span>
                  </span>
                </div>
                {selectedEvent.investigationId && (
                  <button
                    type="button"
                    onClick={() => onNavigate('investigations', selectedEvent.investigationId)}
                    className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    <span>Case {selectedEvent.investigationId}</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{selectedEvent.summary}</p>

              {/* View Mode Tabs */}
              <div className="flex items-center justify-between border-b border-[#1E2636]">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setDetailTab('structured')}
                    className={`pb-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                      detailTab === 'structured'
                        ? 'border-sky-400 text-sky-300'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Structured Fields
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailTab('raw')}
                    className={`pb-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                      detailTab === 'raw'
                        ? 'border-sky-400 text-sky-300'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Raw Event JSON
                  </button>
                </div>
                {detailTab === 'raw' && (
                  <button
                    type="button"
                    onClick={() => handleCopyRaw(selectedEvent)}
                    className="mb-1.5 inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    {copiedId === selectedEvent.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy JSON</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {detailTab === 'structured' ? (
                <div className="space-y-4 text-xs">
                  <div>
                    <div className="text-[11px] font-medium text-slate-400 mb-2">
                      Actor & Origin
                    </div>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 bg-[#0B0E14] border border-[#1E2636] rounded p-3">
                      <div>
                        <dt className="text-[11px] text-slate-500">User</dt>
                        <dd className="font-mono text-slate-200 break-all">{selectedEvent.actor.user}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-slate-500">Role</dt>
                        <dd className="text-slate-200">{selectedEvent.actor.role}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-slate-500">Source IP</dt>
                        <dd className="font-mono text-slate-200">{selectedEvent.actor.sourceIp}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-slate-500">Geolocation</dt>
                        <dd className="text-slate-200">{selectedEvent.actor.geo}</dd>
                      </div>
                    </dl>
                  </div>

                  <div>
                    <div className="text-[11px] font-medium text-slate-400 mb-2">
                      Target Asset
                    </div>
                    <dl className="grid grid-cols-1 gap-y-2 bg-[#0B0E14] border border-[#1E2636] rounded p-3">
                      <div>
                        <dt className="text-[11px] text-slate-500">Host</dt>
                        <dd className="font-mono text-slate-200">{selectedEvent.target.host}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-slate-500">Resource</dt>
                        <dd className="font-mono text-slate-200 break-all">{selectedEvent.target.resource}</dd>
                      </div>
                    </dl>
                  </div>

                  <div>
                    <div className="text-[11px] font-medium text-slate-400 mb-2">
                      Normalized Attributes
                    </div>
                    <div className="bg-[#0B0E14] border border-[#1E2636] rounded divide-y divide-[#1E2636]">
                      {Object.entries(selectedEvent.normalizedFields).map(([k, v]) => (
                        <div key={k} className="px-3 py-2 flex items-center justify-between gap-3">
                          <span className="font-mono text-[11px] text-slate-400">{k}</span>
                          <span className="font-mono text-[11px] text-slate-200 text-right break-all">
                            {String(v)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <pre className="p-3 bg-[#0B0E14] border border-[#1E2636] rounded text-[11px] font-mono text-slate-300 overflow-x-auto max-h-[420px] leading-relaxed">
                  {JSON.stringify(selectedEvent.rawPayload, null, 2)}
                </pre>
              )}
            </div>
          </DataPanel>
        )}
      </div>
    </div>
  );
}
