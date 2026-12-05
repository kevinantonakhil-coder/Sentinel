import { useMemo, useState } from 'react';
import { FolderPlus, Play } from 'lucide-react';
import {
  CorrelationFinding,
  CorrelationScenario,
  EnrichmentPipeline,
} from '../types/intelligence';
import { PageId, SecurityEvent, ThreatIndicator } from '../types/sentinel';
import { DataPanel } from '../components/ui/DataPanel';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { SeverityMarker } from '../components/ui/SeverityMarker';
import { StatusText } from '../components/ui/StatusText';

interface IntelligenceEnginePageProps {
  pipelines: EnrichmentPipeline[];
  scenarios: CorrelationScenario[];
  events: SecurityEvent[];
  indicators: ThreatIndicator[];
  onTogglePipeline: (id: string) => void;
  onEscalateFinding: (finding: CorrelationFinding) => void;
  onNavigate: (page: PageId, entityId?: string) => void;
}

export function IntelligenceEnginePage({
  pipelines,
  scenarios,
  events,
  indicators,
  onTogglePipeline,
  onEscalateFinding,
  onNavigate,
}: IntelligenceEnginePageProps) {
  const [findings, setFindings] = useState<CorrelationFinding[] | null>(null);
  const [lastScanAt, setLastScanAt] = useState<string | null>(null);

  const enrichmentStats = useMemo(() => {
    const iocMatchedEvents = events.filter((e) => e.indicatorMatches.length > 0).length;
    const activePipelines = pipelines.filter((p) => p.enabled).length;
    return { iocMatchedEvents, activePipelines };
  }, [events, pipelines]);

  const runCorrelationScan = () => {
    const detected: CorrelationFinding[] = [];

    for (const scenario of scenarios) {
      const candidateEvents = events.filter((evt) =>
        scenario.requiredCategories.includes(evt.category),
      );

      const distinctCategories = new Set(candidateEvents.map((e) => e.category));
      if (
        candidateEvents.length >= scenario.minMatchedEvents &&
        distinctCategories.size >= Math.min(2, scenario.requiredCategories.length)
      ) {
        const actorCounts = new Map<string, number>();
        const hostCounts = new Map<string, number>();
        const iocSet = new Set<string>();

        for (const evt of candidateEvents) {
          actorCounts.set(evt.actor.user, (actorCounts.get(evt.actor.user) ?? 0) + 1);
          hostCounts.set(evt.target.host, (hostCounts.get(evt.target.host) ?? 0) + 1);
          for (const ioc of evt.indicatorMatches) {
            iocSet.add(ioc);
          }
          // Check dynamic IOC substring matches against live indicator catalog
          const hay = `${evt.actor.sourceIp} ${evt.target.resource} ${JSON.stringify(evt.rawPayload)}`.toLowerCase();
          for (const ind of indicators) {
            if (hay.includes(ind.value.toLowerCase())) {
              iocSet.add(ind.id);
            }
          }
        }

        const sharedActors = Array.from(actorCounts.entries())
          .filter(([, count]) => count >= 1)
          .map(([actor]) => actor)
          .slice(0, 3);
        const sharedHosts = Array.from(hostCounts.keys()).slice(0, 3);

        detected.push({
          id: `FIND-${scenario.id}`,
          scenarioId: scenario.id,
          scenarioName: scenario.name,
          severity: scenario.severity,
          confidence: iocSet.size > 0 ? 'high' : 'medium',
          matchedEventIds: candidateEvents.map((e) => e.id),
          matchedIndicatorIds: Array.from(iocSet),
          sharedActors,
          sharedHosts,
          summary: `${candidateEvents.length} events across ${distinctCategories.size} security domains (${Array.from(distinctCategories).join(', ')}) correlated with ${iocSet.size} IOC matches.`,
          detectedAt: new Date().toISOString(),
        });
      }
    }

    setFindings(detected);
    setLastScanAt(new Date().toISOString());
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Intelligence Engine"
        subtitle="Manage event enrichment pipelines and execute multi-stage cross-source correlation scans in browser memory."
        actions={
          <button
            type="button"
            onClick={runCorrelationScan}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-sky-500/18 border border-sky-500/40 text-sky-300 hover:bg-sky-500/28 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run Correlation Scan</span>
          </button>
        }
      />

      {/* Engine Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#11151E] border border-[#1E2636] rounded-md p-4">
          <div className="text-xs text-slate-400">Active Pipelines</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-100">
            {enrichmentStats.activePipelines}/{pipelines.length}
          </div>
        </div>
        <div className="bg-[#11151E] border border-[#1E2636] rounded-md p-4">
          <div className="text-xs text-slate-400">Events Indexed</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-100">
            {events.length}
          </div>
        </div>
        <div className="bg-[#11151E] border border-[#1E2636] rounded-md p-4">
          <div className="text-xs text-slate-400">IOC-Enriched Events</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-sky-400">
            {enrichmentStats.iocMatchedEvents}
          </div>
        </div>
        <div className="bg-[#11151E] border border-[#1E2636] rounded-md p-4">
          <div className="text-xs text-slate-400">Correlation Scenarios</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-100">
            {scenarios.length}
          </div>
        </div>
      </div>

      {/* Enrichment Pipelines */}
      <DataPanel
        title="Enrichment & Normalization Pipelines"
        subtitle="Toggle processing stages in prototype session state"
        noPadding
      >
        <div className="divide-y divide-[#1E2636]">
          {pipelines.map((pipe) => (
            <div
              key={pipe.id}
              className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 text-xs">
                  <span className="font-mono text-sky-400">{pipe.id}</span>
                  <span className="font-semibold text-slate-100">{pipe.name}</span>
                  <span className="text-[11px] font-mono text-slate-500">· {pipe.stage}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{pipe.description}</p>
                <div className="mt-1.5 text-[11px] font-mono text-slate-500">
                  Target fields: {pipe.targetFields.join(', ')}
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right text-xs">
                  <div className="font-mono text-slate-200 tabular-nums">
                    {pipe.processedCount.toLocaleString()} events
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                    Match rate {pipe.matchRate}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onTogglePipeline(pipe.id)}
                  className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                    pipe.enabled
                      ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20'
                      : 'bg-[#161C28] border-[#252F42] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {pipe.enabled ? 'Enabled' : 'Paused'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </DataPanel>

      {/* Correlation Findings */}
      <DataPanel
        title="Cross-Source Correlation Findings"
        subtitle={
          lastScanAt
            ? `Last client-side scan executed at ${new Date(lastScanAt).toLocaleTimeString()}`
            : 'Execute a scan to chain multi-stage telemetry across identity, endpoint, DNS, and cloud logs'
        }
      >
        {findings === null ? (
          <div className="space-y-3">
            <p className="text-xs text-slate-400">
              Configured correlation scenarios ready to evaluate against {events.length} workspace events and {indicators.length} indicators:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {scenarios.map((sc) => (
                <div
                  key={sc.id}
                  className="p-3 rounded bg-[#0B0E14] border border-[#1E2636] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-slate-400">{sc.id}</span>
                    <SeverityMarker severity={sc.severity} />
                  </div>
                  <div className="font-semibold text-slate-200">{sc.name}</div>
                  <div className="text-[11px] text-slate-400 leading-relaxed">{sc.description}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {sc.requiredCategories.join(' → ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : findings.length === 0 ? (
          <EmptyState
            title="No multi-stage chains correlated"
            description="Current workspace scope does not contain enough cross-category events to satisfy active correlation scenarios."
            actionLabel="Re-run Scan"
            onAction={runCorrelationScan}
          />
        ) : (
          <div className="space-y-3">
            {findings.map((finding) => (
              <div
                key={finding.id}
                className="p-4 rounded bg-[#0B0E14] border border-[#1E2636] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <SeverityMarker severity={finding.severity} />
                    <span className="font-mono text-sky-400">{finding.scenarioId}</span>
                    <StatusText
                      tone={finding.confidence === 'high' ? 'emerald' : 'amber'}
                      label={`${finding.confidence} confidence`}
                    />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-100">{finding.scenarioName}</h3>
                  <p className="text-xs text-slate-300">{finding.summary}</p>
                  <div className="text-[11px] font-mono text-slate-400">
                    Events: {finding.matchedEventIds.join(', ')}
                    {finding.matchedIndicatorIds.length > 0 &&
                      ` · IOCs: ${finding.matchedIndicatorIds.join(', ')}`}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate('event-explorer', finding.matchedEventIds[0])}
                    className="px-3 py-1.5 rounded text-xs font-medium bg-[#161C28] border border-[#252F42] text-slate-200 hover:bg-[#1E2636] whitespace-nowrap cursor-pointer"
                  >
                    Inspect Lead Event
                  </button>
                  <button
                    type="button"
                    onClick={() => onEscalateFinding(finding)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-sky-500/18 border border-sky-500/40 text-sky-300 hover:bg-sky-500/28 whitespace-nowrap cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>Escalate to Case</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </DataPanel>
    </div>
  );
}
