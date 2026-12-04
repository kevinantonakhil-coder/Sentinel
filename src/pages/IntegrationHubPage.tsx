import { useMemo, useState } from 'react';
import { IntegrationItem } from '../types/sentinel';
import { DataPanel } from '../components/ui/DataPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusText } from '../components/ui/StatusText';

interface IntegrationHubPageProps {
  integrations: IntegrationItem[];
}

const CATEGORIES: Array<IntegrationItem['category'] | 'All'> = [
  'All',
  'Cloud & IAM',
  'SIEM & Logs',
  'EDR & Endpoint',
  'Threat Feeds',
  'Ticketing',
];

export function IntegrationHubPage({ integrations }: IntegrationHubPageProps) {
  const [category, setCategory] = useState<IntegrationItem['category'] | 'All'>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      category === 'All'
        ? integrations
        : integrations.filter((item) => item.category === category),
    [integrations, category],
  );

  const selectedItem = useMemo(
    () => integrations.find((i) => i.id === selectedId) ?? null,
    [integrations, selectedId],
  );

  const getStatusMeta = (state: IntegrationItem['connectionState']) => {
    switch (state) {
      case 'connected_demo':
        return { tone: 'emerald' as const, label: 'Demo Stream Active' };
      case 'mock_only':
        return { tone: 'sky' as const, label: 'Mock Adapter' };
      case 'degraded':
        return { tone: 'amber' as const, label: 'Mock (Degraded)' };
      case 'disconnected':
        return { tone: 'slate' as const, label: 'Not Connected' };
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Integration Hub"
        subtitle="Catalog of external security connectors. Synthetic and mock adapters are explicitly distinguished from live integrations."
        actions={
          <div className="flex flex-wrap items-center gap-1 bg-[#11151E] border border-[#1E2636] rounded-md p-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  category === cat
                    ? 'bg-sky-500/18 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        }
      />

      {/* Explicit Prototype Transparency Notice */}
      <div className="bg-[#11151E] border border-[#1E2636] rounded-md px-4 py-3 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span>
          Frontend prototype mode: no external OAuth credentials or live third-party polling workers are active.
        </span>
        <span className="font-mono text-[11px] text-slate-400 shrink-0">
          {integrations.filter((i) => i.connectionState !== 'disconnected').length} simulated ·{' '}
          {integrations.filter((i) => i.connectionState === 'disconnected').length} unconfigured
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((item) => {
          const meta = getStatusMeta(item.connectionState);
          const isSelected = selectedItem?.id === item.id;
          return (
            <DataPanel
              key={item.id}
              className={isSelected ? 'border-sky-500/40' : ''}
            >
              <div className="flex flex-col h-full justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">{item.category}</span>
                    <StatusText tone={meta.tone} label={meta.label} />
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-100">{item.name}</h3>
                  <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                    {item.description}
                  </p>

                  <div className="mt-3 text-[11px] font-mono text-slate-400">
                    {item.capabilities.join(' · ')}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#1E2636] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[11px] text-slate-500">{item.modeLabel}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedId(isSelected ? null : item.id)}
                    className="px-2.5 py-1 rounded bg-[#161C28] border border-[#252F42] text-slate-200 hover:bg-[#1C2434] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isSelected ? 'Hide Spec' : 'Inspect Spec'}
                  </button>
                </div>
              </div>
            </DataPanel>
          );
        })}
      </div>

      {selectedItem && (
        <DataPanel
          title={`${selectedItem.name} — Adapter Configuration Preview`}
          subtitle="Read-only connector contract for future FastAPI plugin implementation"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[11px] text-slate-500">Runtime Status</div>
              <div className="mt-1 text-slate-200 font-medium">{selectedItem.modeLabel}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Last Simulated Sync</div>
              <div className="mt-1 font-mono text-slate-200">
                {selectedItem.lastSync ?? 'Never'}
              </div>
            </div>
            <div className="flex items-center md:justify-end">
              <button
                type="button"
                disabled
                title="Live credential binding requires backend secrets vault"
                className="px-3 py-1.5 rounded bg-[#161C28] border border-[#242E42] text-slate-500 cursor-not-allowed whitespace-nowrap"
              >
                Configure Credentials (Requires Backend)
              </button>
            </div>
          </div>
        </DataPanel>
      )}
    </div>
  );
}
