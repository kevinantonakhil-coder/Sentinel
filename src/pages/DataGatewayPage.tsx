import { ChangeEvent, useState } from 'react';
import { Upload } from 'lucide-react';
import { DataSource } from '../types/sentinel';
import { DataPanel } from '../components/ui/DataPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusText } from '../components/ui/StatusText';

interface DataGatewayPageProps {
  dataSources: DataSource[];
}

interface ParsedPreview {
  fileName: string;
  lineCount: number;
  sampleFields: string[];
  previewText: string;
}

export function DataGatewayPage({ dataSources }: DataGatewayPageProps) {
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);

    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      let sampleFields: string[] = [];

      if (file.name.endsWith('.json') || file.name.endsWith('.ndjson')) {
        const firstObj = JSON.parse(file.name.endsWith('.ndjson') ? lines[0] : text);
        const target = Array.isArray(firstObj) ? firstObj[0] : firstObj;
        if (target && typeof target === 'object') {
          sampleFields = Object.keys(target).slice(0, 10);
        }
      } else if (lines.length > 0) {
        sampleFields = lines[0].split(',').map((h) => h.trim()).slice(0, 10);
      }

      setPreview({
        fileName: file.name,
        lineCount: lines.length,
        sampleFields,
        previewText: lines.slice(0, 6).join('\n'),
      });
    } catch {
      setParseError('Unable to parse file locally. Provide valid JSON, NDJSON, or CSV.');
      setPreview(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Data Gateway"
        subtitle="Manage telemetry collectors and preview local log file schema normalization before ingestion."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <DataPanel
          title="Configured Telemetry Collectors"
          subtitle="Demonstration stream health and protocol bindings"
          className="xl:col-span-7"
          noPadding
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E2636] text-[11px] font-medium text-slate-400">
                  <th className="py-2.5 px-4">Collector</th>
                  <th className="py-2.5 px-3">Protocol</th>
                  <th className="py-2.5 px-3 text-right">Throughput</th>
                  <th className="py-2.5 px-3">Last Event</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2636] text-xs">
                {dataSources.map((ds) => (
                  <tr key={ds.id} className="hover:bg-[#161C28]">
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-200">{ds.name}</div>
                      <div className="text-[11px] text-slate-400">{ds.vendor}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-300">
                      {ds.protocol}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-200 tabular-nums">
                      {ds.eventsPerMin.toLocaleString()} /m
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400">
                      {ds.lastEventAt}
                    </td>
                    <td className="py-2.5 px-4">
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataPanel>

        <DataPanel
          title="Local File Schema Inspector (Client Prototype)"
          subtitle="Inspect JSON, NDJSON, or CSV headers locally in browser memory"
          className="xl:col-span-5"
        >
          <div className="space-y-4">
            <label className="flex flex-col items-center justify-center p-6 border border-dashed border-[#2A354B] rounded-md bg-[#0B0E14] hover:border-sky-500/50 transition-colors cursor-pointer text-center">
              <Upload className="w-5 h-5 text-sky-400 mb-2" />
              <span className="text-xs font-medium text-slate-200">
                Select sample log file (.json, .ndjson, .csv)
              </span>
              <span className="text-[11px] text-slate-500 mt-1">
                Processed locally in browser; no data leaves your device
              </span>
              <input
                type="file"
                accept=".json,.ndjson,.csv,.log"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {parseError && (
              <div className="p-3 rounded border border-red-500/30 bg-red-500/10 text-xs text-red-300">
                {parseError}
              </div>
            )}

            {preview && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between text-slate-300">
                  <span className="font-mono">{preview.fileName}</span>
                  <span className="font-mono text-slate-400">{preview.lineCount} lines</span>
                </div>
                {preview.sampleFields.length > 0 && (
                  <div>
                    <div className="text-[11px] text-slate-400 mb-1">Detected Fields</div>
                    <div className="font-mono text-[11px] text-sky-300">
                      {preview.sampleFields.join(' · ')}
                    </div>
                  </div>
                )}
                <pre className="p-2.5 bg-[#0B0E14] border border-[#1E2636] rounded font-mono text-[11px] text-slate-300 overflow-x-auto max-h-48">
                  {preview.previewText}
                </pre>
              </div>
            )}

            <div className="pt-2 border-t border-[#1E2636] flex items-center justify-between text-[11px] text-slate-500">
              <span>Object storage ingestion worker planned for backend phase</span>
              <button
                type="button"
                disabled
                title="Disabled in frontend prototype"
                className="px-2.5 py-1 rounded bg-[#161C28] border border-[#242E42] text-slate-500 cursor-not-allowed"
              >
                Push to Pipeline
              </button>
            </div>
          </div>
        </DataPanel>
      </div>
    </div>
  );
}
