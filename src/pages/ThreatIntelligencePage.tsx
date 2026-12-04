import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import {
  IndicatorType,
  PageId,
  SecurityEvent,
  ThreatIndicator,
} from '../types/sentinel';
import { DataPanel } from '../components/ui/DataPanel';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { SeverityMarker } from '../components/ui/SeverityMarker';
import { StatusText } from '../components/ui/StatusText';

interface ThreatIntelligencePageProps {
  indicators: ThreatIndicator[];
  events: SecurityEvent[];
  initialSelectedIndicatorId?: string | null;
  onNavigate: (page: PageId, entityId?: string) => void;
}

const INDICATOR_TYPES: Array<{ id: IndicatorType | 'all'; label: string }> = [
  { id: 'all', label: 'All Types' },
  { id: 'ip', label: 'IP Address' },
  { id: 'domain', label: 'Domain' },
  { id: 'sha256', label: 'SHA-256' },
  { id: 'url', label: 'URL' },
  { id: 'user_agent', label: 'User Agent' },
];

export function ThreatIntelligencePage({
  indicators,
  events,
  initialSelectedIndicatorId,
  onNavigate,
}: ThreatIntelligencePageProps) {
  const [typeFilter, setTypeFilter] = useState<IndicatorType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedIndicatorId ?? indicators[0]?.id ?? '',
  );

  useEffect(() => {
    if (initialSelectedIndicatorId) {
      setSelectedId(initialSelectedIndicatorId);
    }
  }, [initialSelectedIndicatorId]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return indicators.filter((ioc) => {
      if (typeFilter !== 'all' && ioc.type !== typeFilter) return false;
      if (q) {
        const hay = `${ioc.id} ${ioc.value} ${ioc.threatActor} ${ioc.campaign} ${ioc.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [indicators, typeFilter, searchQuery]);

  const activeIoc = useMemo(
    () =>
      filtered.find((i) => i.id === selectedId) ??
      indicators.find((i) => i.id === selectedId) ??
      filtered[0] ??
      null,
    [filtered, indicators, selectedId],
  );

  const linkedEvents = useMemo(() => {
    if (!activeIoc) return [];
    return events.filter((e) => activeIoc.relatedEventIds.includes(e.id));
  }, [activeIoc, events]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Threat Intelligence"
        subtitle="Curated indicators of compromise (IOCs), threat actor attributions, and matched telemetry references."
        actions={
          <div className="flex flex-wrap items-center gap-1 bg-[#11151E] border border-[#1E2636] rounded-md p-1">
            {INDICATOR_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === t.id
                    ? 'bg-sky-500/18 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <DataPanel
          title="Indicator Library"
          subtitle={`${filtered.length} indicators`}
          className="xl:col-span-7"
          noPadding
        >
          <div className="p-3 border-b border-[#1E2636]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search IP, domain, hash, campaign, or threat actor..."
                className="w-full h-8 pl-8 pr-3 bg-[#0B0E14] border border-[#1E2636] rounded text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No matching indicators"
              description="Clear the search filter or select All Types to view the threat intelligence repository."
              actionLabel="Reset Filters"
              onAction={() => {
                setSearchQuery('');
                setTypeFilter('all');
              }}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1E2636] text-[11px] font-medium text-slate-400">
                    <th className="py-2.5 px-4">Indicator</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Severity</th>
                    <th className="py-2.5 px-3">Confidence</th>
                    <th className="py-2.5 px-4">Threat Actor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2636] text-xs">
                  {filtered.map((ioc) => {
                    const active = ioc.id === activeIoc?.id;
                    return (
                      <tr
                        key={ioc.id}
                        onClick={() => setSelectedId(ioc.id)}
                        className={`cursor-pointer transition-colors ${
                          active ? 'bg-sky-500/10' : 'hover:bg-[#161C28]'
                        }`}
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-mono text-slate-100 truncate max-w-[230px]">
                            {ioc.value}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {ioc.id} · {ioc.tlp}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-300">
                          {ioc.type}
                        </td>
                        <td className="py-2.5 px-3">
                          <SeverityMarker severity={ioc.severity} />
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusText
                            tone={
                              ioc.confidence === 'high'
                                ? 'emerald'
                                : ioc.confidence === 'medium'
                                  ? 'amber'
                                  : 'slate'
                            }
                            label={ioc.confidence}
                          />
                        </td>
                        <td className="py-2.5 px-4 text-slate-300 truncate max-w-[160px]">
                          {ioc.threatActor}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </DataPanel>

        {activeIoc && (
          <DataPanel
            title={`${activeIoc.id} — Indicator Context`}
            subtitle={`${activeIoc.sourceFeed} · ${activeIoc.tlp}`}
            className="xl:col-span-5"
          >
            <div className="space-y-4 text-xs">
              <div className="p-3 bg-[#0B0E14] border border-[#1E2636] rounded">
                <div className="text-[11px] text-slate-500 mb-1">Observable Value</div>
                <div className="font-mono text-slate-100 break-all">{activeIoc.value}</div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <SeverityMarker severity={activeIoc.severity} />
                <span className="text-slate-400">
                  Confidence: <span className="text-slate-200 font-medium">{activeIoc.confidence}</span>
                </span>
                <span className="text-slate-400">
                  Campaign: <span className="text-slate-200">{activeIoc.campaign}</span>
                </span>
              </div>

              <p className="text-slate-300 leading-relaxed">{activeIoc.description}</p>

              <dl className="grid grid-cols-2 gap-3 p-3 bg-[#0B0E14] border border-[#1E2636] rounded">
                <div>
                  <dt className="text-[11px] text-slate-500">Threat Actor</dt>
                  <dd className="text-slate-200 mt-0.5">{activeIoc.threatActor}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Tags</dt>
                  <dd className="text-slate-300 font-mono text-[11px] mt-0.5">
                    {activeIoc.tags.join(', ')}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">First Seen</dt>
                  <dd className="font-mono text-slate-200 mt-0.5">{activeIoc.firstSeen}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Last Seen</dt>
                  <dd className="font-mono text-slate-200 mt-0.5">{activeIoc.lastSeen}</dd>
                </div>
              </dl>

              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-2">
                  Related Telemetry Events ({linkedEvents.length})
                </div>
                {linkedEvents.length === 0 ? (
                  <div className="text-slate-500 text-xs">
                    No events matched in the current workspace scope.
                  </div>
                ) : (
                  <div className="divide-y divide-[#1E2636] border border-[#1E2636] rounded bg-[#0B0E14]">
                    {linkedEvents.map((evt) => (
                      <button
                        key={evt.id}
                        type="button"
                        onClick={() => onNavigate('event-explorer', evt.id)}
                        className="w-full text-left px-3 py-2.5 hover:bg-[#161C28] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sky-400">{evt.id}</span>
                            <span className="text-slate-200 font-medium truncate">{evt.action}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            {evt.actor.user} → {evt.target.host}
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </DataPanel>
        )}
      </div>
    </div>
  );
}
