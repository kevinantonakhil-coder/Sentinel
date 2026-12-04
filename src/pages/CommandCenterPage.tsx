import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { ArrowUpRight } from 'lucide-react';
import { EVENT_VOLUME_24H } from '../data/platform';
import {
  DataSource,
  Investigation,
  PageId,
  SecurityEvent,
  Severity,
  SystemNotification,
} from '../types/sentinel';
import { formatTimeShort } from '../utils/formatters';
import { DataPanel } from '../components/ui/DataPanel';
import { EChartBox } from '../components/ui/EChartBox';
import { PageHeader } from '../components/ui/PageHeader';
import { SeverityMarker } from '../components/ui/SeverityMarker';
import { StatusText } from '../components/ui/StatusText';

interface CommandCenterPageProps {
  events: SecurityEvent[];
  investigations: Investigation[];
  dataSources: DataSource[];
  notifications: SystemNotification[];
  timeMode: 'utc' | 'local';
  onNavigate: (page: PageId, entityId?: string) => void;
}

export function CommandCenterPage({
  events,
  investigations,
  dataSources,
  notifications,
  timeMode,
  onNavigate,
}: CommandCenterPageProps) {
  const counts = useMemo(() => {
    const sevMap: Record<Severity, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      info: 0,
    };
    for (const evt of events) {
      sevMap[evt.severity] += 1;
    }
    const openCases = investigations.filter((i) => i.status !== 'closed').length;
    const healthySources = dataSources.filter((d) => d.status === 'healthy').length;
    return { sevMap, openCases, healthySources };
  }, [events, investigations, dataSources]);

  const volumeOption: EChartsOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#151B26',
        borderColor: '#273247',
        textStyle: { color: '#E2E8F0', fontSize: 12 },
      },
      grid: { left: 44, right: 16, top: 20, bottom: 28 },
      xAxis: {
        type: 'category',
        data: EVENT_VOLUME_24H.map((d) => d.hour),
        axisLine: { lineStyle: { color: '#242E42' } },
        axisLabel: { color: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#1B2332' } },
        axisLabel: { color: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      series: [
        {
          name: 'Normalized Events',
          type: 'bar',
          data: EVENT_VOLUME_24H.map((d) => d.total),
          barWidth: '52%',
          itemStyle: { color: '#0EA5E9', borderRadius: [2, 2, 0, 0] },
        },
        {
          name: 'Alert Triggers',
          type: 'line',
          smooth: false,
          data: EVENT_VOLUME_24H.map((d) => d.alerts * 320),
          symbol: 'circle',
          symbolSize: 5,
          lineStyle: { color: '#F97316', width: 2 },
          itemStyle: { color: '#F97316' },
        },
      ],
    }),
    [],
  );

  const severityOption: EChartsOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: '#151B26',
        borderColor: '#273247',
        textStyle: { color: '#E2E8F0', fontSize: 12 },
      },
      grid: { left: 76, right: 24, top: 12, bottom: 20 },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#1B2332' } },
        axisLabel: { color: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      yAxis: {
        type: 'category',
        data: ['Info', 'Low', 'Medium', 'High', 'Critical'],
        axisLine: { lineStyle: { color: '#242E42' } },
        axisLabel: { color: '#CBD5E1', fontSize: 11 },
      },
      series: [
        {
          name: 'Events',
          type: 'bar',
          barWidth: 14,
          data: [
            { value: counts.sevMap.info, itemStyle: { color: '#64748B' } },
            { value: counts.sevMap.low, itemStyle: { color: '#38BDF8' } },
            { value: counts.sevMap.medium, itemStyle: { color: '#FBBF24' } },
            { value: counts.sevMap.high, itemStyle: { color: '#F97316' } },
            { value: counts.sevMap.critical, itemStyle: { color: '#EF4444' } },
          ],
        },
      ],
    }),
    [counts.sevMap],
  );

  const alertEvents = useMemo(
    () => events.filter((e) => e.severity === 'critical' || e.severity === 'high').slice(0, 6),
    [events],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Command Center"
        subtitle="Unified operational overview of security telemetry, active investigations, and sensor ingestion health."
        actions={
          <button
            type="button"
            onClick={() => onNavigate('event-explorer')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-sky-500/15 border border-sky-500/35 text-sky-300 hover:bg-sky-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Inspect Event Stream</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#11151E] border border-[#1E2636] rounded-md p-4">
          <div className="text-xs text-slate-400">Critical & High Alerts</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-100">
              {counts.sevMap.critical + counts.sevMap.high}
            </span>
            <span className="text-xs text-red-400 font-mono tabular-nums">
              {counts.sevMap.critical} critical
            </span>
          </div>
        </div>

        <div className="bg-[#11151E] border border-[#1E2636] rounded-md p-4">
          <div className="text-xs text-slate-400">Active Investigations</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-100">
              {counts.openCases}
            </span>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {investigations.length} total cases
            </span>
          </div>
        </div>

        <div className="bg-[#11151E] border border-[#1E2636] rounded-md p-4">
          <div className="text-xs text-slate-400">Normalized Events (Scope)</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-100">
              {events.length}
            </span>
            <span className="text-xs text-sky-400 font-mono tabular-nums">OCSF v1.1</span>
          </div>
        </div>

        <div className="bg-[#11151E] border border-[#1E2636] rounded-md p-4">
          <div className="text-xs text-slate-400">Healthy Data Sources</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-100">
              {counts.healthySources}/{dataSources.length}
            </span>
            <span className="text-xs text-emerald-400 font-mono tabular-nums">
              {dataSources.reduce((acc, s) => acc + s.eventsPerMin, 0).toLocaleString()} eps/m
            </span>
          </div>
        </div>
      </div>

      {/* Primary Visualization Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <DataPanel
          title="Event Ingestion & Alert Volume (24h)"
          subtitle="Hourly telemetry throughput against rule trigger cadence"
          className="xl:col-span-2"
        >
          <EChartBox option={volumeOption} height={240} />
        </DataPanel>

        <DataPanel
          title="Severity Distribution"
          subtitle="Current workspace event breakdown"
        >
          <EChartBox option={severityOption} height={240} />
        </DataPanel>
      </div>

      {/* Priority Alerts & Recent Investigations */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <DataPanel
          title="Priority Alert Summary"
          subtitle="High and critical detections requiring triage"
          headerAction={
            <button
              type="button"
              onClick={() => onNavigate('event-explorer')}
              className="text-xs text-sky-400 hover:text-sky-300 whitespace-nowrap cursor-pointer"
            >
              View all events
            </button>
          }
          className="xl:col-span-2"
          noPadding
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E2636] text-[11px] font-medium text-slate-400">
                  <th className="py-2.5 px-4">Severity</th>
                  <th className="py-2.5 px-3">Event</th>
                  <th className="py-2.5 px-3">Actor / Source</th>
                  <th className="py-2.5 px-3">Target</th>
                  <th className="py-2.5 px-4 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2636] text-xs">
                {alertEvents.map((evt) => (
                  <tr
                    key={evt.id}
                    onClick={() => onNavigate('event-explorer', evt.id)}
                    className="hover:bg-[#161C28] transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-4">
                      <SeverityMarker severity={evt.severity} />
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-200">{evt.action}</div>
                      <div className="text-[11px] font-mono text-slate-400">{evt.id}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-slate-300 truncate max-w-[180px]">{evt.actor.user}</div>
                      <div className="text-[11px] font-mono text-slate-500">{evt.actor.sourceIp}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-300 truncate max-w-[190px]">
                      {evt.target.host}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {formatTimeShort(evt.timestamp, timeMode)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataPanel>

        <DataPanel
          title="Recent Investigations"
          subtitle="Active case queue"
          headerAction={
            <button
              type="button"
              onClick={() => onNavigate('investigations')}
              className="text-xs text-sky-400 hover:text-sky-300 whitespace-nowrap cursor-pointer"
            >
              Open studio
            </button>
          }
          noPadding
        >
          <div className="divide-y divide-[#1E2636]">
            {investigations.slice(0, 4).map((inv) => (
              <button
                key={inv.id}
                type="button"
                onClick={() => onNavigate('investigations', inv.id)}
                className="w-full text-left px-4 py-3 hover:bg-[#161C28] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-sky-400">{inv.caseNumber}</span>
                  <SeverityMarker severity={inv.severity} />
                </div>
                <div className="mt-1 text-xs font-medium text-slate-200 line-clamp-2">
                  {inv.title}
                </div>
                <div className="mt-1.5 text-[11px] text-slate-400">
                  {inv.assignee} · {inv.status.replace('_', ' ')} · {inv.evidence.length} evidence
                </div>
              </button>
            ))}
          </div>
        </DataPanel>
      </div>

      {/* Data Sources & System Notifications */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <DataPanel
          title="Data Source Status"
          subtitle="Configured telemetry collectors (synthetic stream)"
          headerAction={
            <button
              type="button"
              onClick={() => onNavigate('data-gateway')}
              className="text-xs text-sky-400 hover:text-sky-300 whitespace-nowrap cursor-pointer"
            >
              Data Gateway
            </button>
          }
          noPadding
        >
          <div className="divide-y divide-[#1E2636]">
            {dataSources.slice(0, 5).map((ds) => (
              <div
                key={ds.id}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-200 truncate">{ds.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {ds.vendor} · {ds.protocol}
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                    {ds.eventsPerMin.toLocaleString()} /min
                  </span>
                  <StatusText
                    tone={
                      ds.status === 'healthy'
                        ? 'emerald'
                        : ds.status === 'lagging'
                          ? 'amber'
                          : 'slate'
                    }
                    label={
                      ds.status === 'healthy'
                        ? 'Healthy'
                        : ds.status === 'lagging'
                          ? 'Lagging'
                          : 'Paused'
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </DataPanel>

        <DataPanel
          title="System Notifications"
          subtitle="Platform health and operational advisories"
          noPadding
        >
          <div className="divide-y divide-[#1E2636]">
            {notifications.map((notif) => (
              <button
                key={notif.id}
                type="button"
                onClick={() => notif.targetPage && onNavigate(notif.targetPage)}
                className="w-full text-left px-4 py-3 hover:bg-[#161C28] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <SeverityMarker severity={notif.severity} />
                  <span className="text-[11px] font-mono text-slate-500">{notif.timestamp}</span>
                </div>
                <div className="mt-1 text-xs font-medium text-slate-200">{notif.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">{notif.detail}</div>
              </button>
            ))}
          </div>
        </DataPanel>
      </div>
    </div>
  );
}
