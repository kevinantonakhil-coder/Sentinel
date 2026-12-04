import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { ANALYTICS_TREND_DATA } from '../data/platform';
import { Investigation, SecurityEvent } from '../types/sentinel';
import { DataPanel } from '../components/ui/DataPanel';
import { EChartBox } from '../components/ui/EChartBox';
import { PageHeader } from '../components/ui/PageHeader';

interface AnalyticsLabPageProps {
  events: SecurityEvent[];
  investigations: Investigation[];
}

export function AnalyticsLabPage({ events, investigations }: AnalyticsLabPageProps) {
  const [dateRange, setDateRange] = useState<'7d' | '14d' | '30d'>('14d');
  const series = ANALYTICS_TREND_DATA[dateRange];

  const severityTrendOption: EChartsOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#151B26',
        borderColor: '#273247',
        textStyle: { color: '#E2E8F0', fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 0,
        textStyle: { color: '#94A3B8', fontSize: 11 },
      },
      grid: { left: 40, right: 16, top: 36, bottom: 26 },
      xAxis: {
        type: 'category',
        data: series.dates,
        axisLine: { lineStyle: { color: '#242E42' } },
        axisLabel: { color: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#1B2332' } },
        axisLabel: { color: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      series: [
        { name: 'Low', type: 'bar', stack: 'sev', data: series.low, itemStyle: { color: '#38BDF8' } },
        { name: 'Medium', type: 'bar', stack: 'sev', data: series.medium, itemStyle: { color: '#FBBF24' } },
        { name: 'High', type: 'bar', stack: 'sev', data: series.high, itemStyle: { color: '#F97316' } },
        { name: 'Critical', type: 'bar', stack: 'sev', data: series.critical, itemStyle: { color: '#EF4444' } },
      ],
    }),
    [series],
  );

  const mttrOption: EChartsOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#151B26',
        borderColor: '#273247',
        textStyle: { color: '#E2E8F0', fontSize: 12 },
      },
      grid: { left: 42, right: 16, top: 20, bottom: 26 },
      xAxis: {
        type: 'category',
        data: series.dates,
        axisLine: { lineStyle: { color: '#242E42' } },
        axisLabel: { color: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      yAxis: {
        type: 'value',
        name: 'Hours',
        nameTextStyle: { color: '#64748B', fontSize: 11 },
        splitLine: { lineStyle: { color: '#1B2332' } },
        axisLabel: { color: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      series: [
        {
          name: 'Mean Time to Contain (h)',
          type: 'line',
          data: series.mttrHours,
          smooth: false,
          lineStyle: { color: '#38BDF8', width: 2 },
          itemStyle: { color: '#38BDF8' },
          areaStyle: { color: 'rgba(56, 189, 248, 0.12)' },
        },
      ],
    }),
    [series],
  );

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const evt of events) {
      map.set(evt.category, (map.get(evt.category) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [events]);

  const categoryOption: EChartsOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: '#151B26',
        borderColor: '#273247',
        textStyle: { color: '#E2E8F0', fontSize: 12 },
      },
      grid: { left: 108, right: 24, top: 12, bottom: 20 },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#1B2332' } },
        axisLabel: { color: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      yAxis: {
        type: 'category',
        data: categoryCounts.map((c) => c.name),
        axisLine: { lineStyle: { color: '#242E42' } },
        axisLabel: { color: '#CBD5E1', fontSize: 11 },
      },
      series: [
        {
          name: 'Events',
          type: 'bar',
          barWidth: 14,
          data: categoryCounts.map((c) => c.value),
          itemStyle: { color: '#0EA5E9' },
        },
      ],
    }),
    [categoryCounts],
  );

  const caseStats = useMemo(() => {
    const open = investigations.filter((c) => c.status === 'open').length;
    const inProgress = investigations.filter((c) => c.status === 'in_progress').length;
    const contained = investigations.filter((c) => c.status === 'contained').length;
    const closed = investigations.filter((c) => c.status === 'closed').length;
    return [
      { label: 'Open Triage', count: open },
      { label: 'In Progress', count: inProgress },
      { label: 'Contained', count: contained },
      { label: 'Closed', count: closed },
    ];
  }, [investigations]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics Lab"
        subtitle="Longitudinal security alert trends, category breakdown, and investigation containment metrics."
        actions={
          <div className="flex items-center bg-[#11151E] border border-[#1E2636] rounded-md p-1">
            {(['7d', '14d', '30d'] as const).map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => setDateRange(range)}
                className={`px-3 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
                  dateRange === range
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Last {range}
              </button>
            ))}
          </div>
        }
      />

      {/* Investigation Statistics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {caseStats.map((stat) => (
          <div key={stat.label} className="bg-[#11151E] border border-[#1E2636] rounded-md p-4">
            <div className="text-xs text-slate-400">{stat.label}</div>
            <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-100">
              {stat.count}
            </div>
          </div>
        ))}
      </div>

      {/* Main Stacked Severity Trend */}
      <DataPanel
        title="Alert Volume & Severity Trends"
        subtitle={`Aggregated synthetic detections over the selected ${dateRange} window`}
      >
        <EChartBox option={severityTrendOption} height={290} />
      </DataPanel>

      {/* Secondary Analytics Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <DataPanel
          title="Event Category Distribution"
          subtitle="Normalized telemetry split by security domain"
        >
          <EChartBox option={categoryOption} height={240} />
        </DataPanel>

        <DataPanel
          title="Mean Time to Contain (MTTR)"
          subtitle="Average hours from detection trigger to host/identity containment"
        >
          <EChartBox option={mttrOption} height={240} />
        </DataPanel>
      </div>
    </div>
  );
}
