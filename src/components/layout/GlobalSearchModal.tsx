import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FileSearch, FolderKanban, Radar, Search, ShieldAlert, X } from 'lucide-react';
import {
  DetectionRule,
  Investigation,
  PageId,
  SecurityEvent,
  ThreatIndicator,
} from '../../types/sentinel';
import { SeverityMarker } from '../ui/SeverityMarker';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  events: SecurityEvent[];
  investigations: Investigation[];
  rules: DetectionRule[];
  indicators: ThreatIndicator[];
  onJump: (page: PageId, entityId?: string) => void;
}

export function GlobalSearchModal({
  open,
  onClose,
  events,
  investigations,
  rules,
  indicators,
  onJump,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (text: string) => (q === '' ? true : text.toLowerCase().includes(q));

    return {
      events: events
        .filter((e) =>
          match(`${e.id} ${e.action} ${e.summary} ${e.actor.user} ${e.actor.sourceIp} ${e.target.host}`),
        )
        .slice(0, 4),
      investigations: investigations
        .filter((i) => match(`${i.id} ${i.caseNumber} ${i.title} ${i.assignee}`))
        .slice(0, 3),
      indicators: indicators
        .filter((ioc) => match(`${ioc.id} ${ioc.value} ${ioc.threatActor} ${ioc.campaign}`))
        .slice(0, 3),
      rules: rules
        .filter((r) => match(`${r.id} ${r.name} ${r.mitreTechnique}`))
        .slice(0, 3),
    };
  }, [query, events, investigations, indicators, rules]);

  if (!open) return null;

  const totalMatches =
    results.events.length +
    results.investigations.length +
    results.indicators.length +
    results.rules.length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4">
      <div className="fixed inset-0 bg-black/75" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global intelligence search"
        className="relative w-full max-w-2xl bg-[#11151E] border border-[#283246] rounded-md shadow-2xl overflow-hidden z-10"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#1E2636]">
          <Search className="w-4 h-4 text-sky-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search event IDs, IP addresses, MITRE techniques, cases, or indicators..."
            className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 text-slate-400 hover:text-slate-200 rounded hover:bg-[#1A2233] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto divide-y divide-[#1E2636]">
          {totalMatches === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-slate-400">
              No matching events, investigations, indicators, or detection rules found for "{query}".
            </div>
          ) : (
            <>
              {results.investigations.length > 0 && (
                <div className="p-2">
                  <div className="px-2 py-1 text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                    <FolderKanban className="w-3.5 h-3.5" />
                    <span>Investigations</span>
                  </div>
                  {results.investigations.map((inv) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => {
                        onJump('investigations', inv.id);
                        onClose();
                      }}
                      className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded hover:bg-[#171E2C] text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono text-sky-400">{inv.caseNumber}</span>
                          <span className="text-slate-200 font-medium truncate">{inv.title}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Assignee: {inv.assignee} · {inv.relatedEventIds.length} linked events
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <SeverityMarker severity={inv.severity} />
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results.events.length > 0 && (
                <div className="p-2">
                  <div className="px-2 py-1 text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                    <FileSearch className="w-3.5 h-3.5" />
                    <span>Security Events</span>
                  </div>
                  {results.events.map((evt) => (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => {
                        onJump('event-explorer', evt.id);
                        onClose();
                      }}
                      className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded hover:bg-[#171E2C] text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono text-slate-300">{evt.id}</span>
                          <span className="text-slate-200 font-medium truncate">{evt.action}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {evt.actor.user} · {evt.actor.sourceIp} → {evt.target.host}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <SeverityMarker severity={evt.severity} />
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results.indicators.length > 0 && (
                <div className="p-2">
                  <div className="px-2 py-1 text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                    <Radar className="w-3.5 h-3.5" />
                    <span>Threat Indicators</span>
                  </div>
                  {results.indicators.map((ioc) => (
                    <button
                      key={ioc.id}
                      type="button"
                      onClick={() => {
                        onJump('threat-intelligence', ioc.id);
                        onClose();
                      }}
                      className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded hover:bg-[#171E2C] text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono text-sky-400">{ioc.id}</span>
                          <span className="font-mono text-slate-200 truncate">{ioc.value}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {ioc.threatActor} · {ioc.campaign}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <SeverityMarker severity={ioc.severity} />
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results.rules.length > 0 && (
                <div className="p-2">
                  <div className="px-2 py-1 text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Detection Rules</span>
                  </div>
                  {results.rules.map((rule) => (
                    <button
                      key={rule.id}
                      type="button"
                      onClick={() => {
                        onJump('detection-studio', rule.id);
                        onClose();
                      }}
                      className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded hover:bg-[#171E2C] text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono text-slate-300">{rule.id}</span>
                          <span className="text-slate-200 font-medium truncate">{rule.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{rule.mitreTechnique}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <SeverityMarker severity={rule.severity} />
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
