import { ChangeEvent, useState } from 'react';
import { ArrowRight, CheckCircle2, Play, Upload } from 'lucide-react';
import {
  DataSource,
  PageId,
  SecurityEvent,
  ThreatIndicator,
} from '../types/sentinel';
import {
  normalizeLogRecordsToEvents,
  parseRawLogRecords,
  SAMPLE_INGESTION_BATCH,
} from '../utils/logNormalizer';
import { DataPanel } from '../components/ui/DataPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusText } from '../components/ui/StatusText';

interface DataGatewayPageProps {
  dataSources: DataSource[];
  activeWorkspaceId: string;
  indicators: ThreatIndicator[];
  onIngestEvents: (events: SecurityEvent[]) => void;
  onNavigate: (page: PageId, entityId?: string) => void;
}

interface ParsedPreview {
  fileName: string;
  records: Record<string, unknown>[];
  sampleFields: string[];
  previewText: string;
}

export function DataGatewayPage({
  dataSources,
  activeWorkspaceId,
  indicators,
  onIngestEvents,
  onNavigate,
}: DataGatewayPageProps) {
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [ingestedResult, setIngestedResult] = useState<{
    count: number;
    firstId: string;
  } | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    setIngestedResult(null);

    try {
      const text = await file.text();
      const records = parseRawLogRecords(file.name, text);
      if (records.length === 0) {
        setParseError('No structured JSON, NDJSON, or CSV records found in file.');
        setPreview(null);
        return;
      }
      const sampleFields = Object.keys(records[0]).slice(0, 12);
      setPreview({
        fileName: file.name,
        records,
        sampleFields,
        previewText: JSON.stringify(records.slice(0, 3), null, 2),
      });
    } catch {
      setParseError('Unable to parse file locally. Provide valid JSON, NDJSON, or CSV.');
      setPreview(null);
    }
  };

  const handleLoadSampleBatch = () => {
    setParseError(null);
    setIngestedResult(null);
    setPreview({
      fileName: 'sample-attack-replay.json',
      records: SAMPLE_INGESTION_BATCH,
      sampleFields: Object.keys(SAMPLE_INGESTION_BATCH[0]),
      previewText: JSON.stringify(SAMPLE_INGESTION_BATCH.slice(0, 2), null, 2),
    });
  };

  const handleIngest = () => {
    if (!preview || preview.records.length === 0) return;
    const normalized = normalizeLogRecordsToEvents(
      preview.records,
      preview.fileName.replace(/\.[^.]+$/, ''),
      activeWorkspaceId,
      indicators,
    );
    onIngestEvents(normalized);
    setIngestedResult({
      count: normalized.length,
      firstId: normalized[0]?.id ?? '',
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Data Gateway"
        subtitle="Manage telemetry collectors and normalize JSON, NDJSON, or CSV logs directly into Event Explorer."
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
          title="Client-Side Log Ingestion & OCSF Normalizer"
          subtitle="Parse local logs in browser memory, match IOCs, and append to Event Explorer"
          className="xl:col-span-5"
        >
          <div className="space-y-4">
            <label className="flex flex-col items-center justify-center p-5 border border-dashed border-[#2A354B] rounded-md bg-[#0B0E14] hover:border-sky-500/50 transition-colors cursor-pointer text-center">
              <Upload className="w-5 h-5 text-sky-400 mb-2" />
              <span className="text-xs font-medium text-slate-200">
                Upload sample log file (.json, .ndjson, .csv)
              </span>
              <span className="text-[11px] text-slate-500 mt-1">
                Normalized locally into OCSF event schema (up to 100 rows per batch)
              </span>
              <input
                type="file"
                accept=".json,.ndjson,.csv,.log"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Or test immediately with built-in telemetry:</span>
              <button
                type="button"
                onClick={handleLoadSampleBatch}
                className="px-2.5 py-1 rounded bg-[#161C28] border border-[#252F42] text-slate-200 hover:bg-[#1E2636] cursor-pointer whitespace-nowrap"
              >
                Load Sample Batch
              </button>
            </div>

            {parseError && (
              <div className="p-3 rounded border border-red-500/30 bg-red-500/10 text-xs text-red-300">
                {parseError}
              </div>
            )}

            {preview && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between text-slate-300">
                  <span className="font-mono">{preview.fileName}</span>
                  <span className="font-mono text-slate-400">
                    {preview.records.length} records
                  </span>
                </div>
                {preview.sampleFields.length > 0 && (
                  <div>
                    <div className="text-[11px] text-slate-400 mb-1">Detected Fields</div>
                    <div className="font-mono text-[11px] text-sky-300">
                      {preview.sampleFields.join(' · ')}
                    </div>
                  </div>
                )}
                <pre className="p-2.5 bg-[#0B0E14] border border-[#1E2636] rounded font-mono text-[11px] text-slate-300 overflow-x-auto max-h-40">
                  {preview.previewText}
                </pre>

                <button
                  type="button"
                  onClick={handleIngest}
                  className="w-full inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded text-xs font-medium bg-sky-500/18 border border-sky-500/40 text-sky-300 hover:bg-sky-500/28 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Normalize & Ingest {preview.records.length} Events</span>
                </button>
              </div>
            )}

            {ingestedResult && (
              <div className="p-3 rounded border border-emerald-500/35 bg-emerald-500/10 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Ingested {ingestedResult.count} normalized events into workspace.</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('event-explorer', ingestedResult.firstId)}
                  className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 whitespace-nowrap cursor-pointer"
                >
                  <span>Inspect</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </DataPanel>
      </div>
    </div>
  );
}
