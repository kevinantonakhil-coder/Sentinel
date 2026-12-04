import { RotateCcw } from 'lucide-react';
import { DataPanel } from '../components/ui/DataPanel';
import { PageHeader } from '../components/ui/PageHeader';

interface SettingsPageProps {
  timeMode: 'utc' | 'local';
  onChangeTimeMode: (mode: 'utc' | 'local') => void;
  onResetPrototypeState: () => void;
}

export function SettingsPage({
  timeMode,
  onChangeTimeMode,
  onResetPrototypeState,
}: SettingsPageProps) {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        subtitle="Analyst interface preferences and local prototype session controls."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DataPanel
          title="Display & Timezone Preferences"
          subtitle="Applied immediately across Event Explorer, Command Center, and Investigation timelines"
        >
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="font-medium text-slate-200">Timestamp Representation</div>
                <div className="text-slate-400 mt-0.5">
                  Choose between normalized UTC timestamps or browser local time.
                </div>
              </div>
              <div className="flex items-center bg-[#0B0E14] border border-[#1E2636] rounded p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeTimeMode('utc')}
                  className={`px-3 py-1 rounded font-mono text-xs cursor-pointer ${
                    timeMode === 'utc'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  UTC
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTimeMode('local')}
                  className={`px-3 py-1 rounded font-mono text-xs cursor-pointer ${
                    timeMode === 'local'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Local
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-[#1E2636] flex items-center justify-between gap-4">
              <div>
                <div className="font-medium text-slate-200">Interface Theme</div>
                <div className="text-slate-400 mt-0.5">
                  SENTINEL uses a calibrated graphite dark interface for extended SOC sessions.
                </div>
              </div>
              <span className="font-mono text-slate-300 shrink-0">Graphite Dark</span>
            </div>
          </div>
        </DataPanel>

        <DataPanel
          title="Prototype Architecture & Session State"
          subtitle="Zero-cost frontend demonstration configuration"
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-300 leading-relaxed">
              This prototype operates exclusively on local synthetic datasets structured behind a
              REST-ready TypeScript service interface (<span className="font-mono text-slate-200">sentinelApi</span>),
              ready for future integration with FastAPI, PostgreSQL, and Redis workers.
            </p>
            <div className="pt-3 border-t border-[#1E2636] flex items-center justify-between gap-4">
              <div>
                <div className="font-medium text-slate-200">Reset Demonstration Changes</div>
                <div className="text-slate-400 mt-0.5">
                  Restores edited rule drafts, case notes, and added workspace users.
                </div>
              </div>
              <button
                type="button"
                onClick={onResetPrototypeState}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#182030] border border-[#2B374D] text-slate-200 hover:bg-[#1F293D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset State</span>
              </button>
            </div>
          </div>
        </DataPanel>
      </div>
    </div>
  );
}
