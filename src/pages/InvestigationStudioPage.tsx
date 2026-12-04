import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Plus, ShieldCheck } from 'lucide-react';
import {
  Investigation,
  InvestigationPriority,
  InvestigationStatus,
  PageId,
} from '../types/sentinel';
import { formatTimestamp } from '../utils/formatters';
import { DataPanel } from '../components/ui/DataPanel';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { SeverityMarker } from '../components/ui/SeverityMarker';
import { StatusText } from '../components/ui/StatusText';

interface InvestigationStudioPageProps {
  investigations: Investigation[];
  initialSelectedCaseId?: string | null;
  timeMode: 'utc' | 'local';
  onUpdateInvestigation: (updated: Investigation) => void;
  onNavigate: (page: PageId, entityId?: string) => void;
}

const STATUS_LABELS: Record<InvestigationStatus, { label: string; tone: 'sky' | 'amber' | 'emerald' | 'slate' }> = {
  open: { label: 'Open', tone: 'sky' },
  in_progress: { label: 'In Progress', tone: 'amber' },
  contained: { label: 'Contained', tone: 'emerald' },
  closed: { label: 'Closed', tone: 'slate' },
};

export function InvestigationStudioPage({
  investigations,
  initialSelectedCaseId,
  timeMode,
  onUpdateInvestigation,
  onNavigate,
}: InvestigationStudioPageProps) {
  const [statusFilter, setStatusFilter] = useState<InvestigationStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedCaseId ?? investigations[0]?.id ?? '',
  );
  const [newNote, setNewNote] = useState('');

  useEffect(() => {
    if (initialSelectedCaseId) {
      setSelectedId(initialSelectedCaseId);
    }
  }, [initialSelectedCaseId]);

  const filteredCases = useMemo(() => {
    if (statusFilter === 'all') return investigations;
    return investigations.filter((c) => c.status === statusFilter);
  }, [investigations, statusFilter]);

  const activeCase = useMemo(
    () =>
      filteredCases.find((c) => c.id === selectedId) ??
      investigations.find((c) => c.id === selectedId) ??
      filteredCases[0] ??
      null,
    [filteredCases, investigations, selectedId],
  );

  const handleStatusChange = (status: InvestigationStatus) => {
    if (!activeCase) return;
    onUpdateInvestigation({
      ...activeCase,
      status,
      updatedAt: new Date().toISOString(),
      timeline: [
        ...activeCase.timeline,
        {
          id: `TL-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: 'Elena Vance (Demo)',
          action: `Status changed to ${STATUS_LABELS[status].label}`,
          detail: 'Updated in frontend prototype session state.',
          kind: 'analyst_note',
        },
      ],
    });
  };

  const handlePriorityChange = (priority: InvestigationPriority) => {
    if (!activeCase) return;
    onUpdateInvestigation({
      ...activeCase,
      priority,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddNote = (e: FormEvent) => {
    e.preventDefault();
    if (!activeCase || !newNote.trim()) return;
    onUpdateInvestigation({
      ...activeCase,
      updatedAt: new Date().toISOString(),
      timeline: [
        ...activeCase.timeline,
        {
          id: `TL-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: 'Elena Vance (Demo)',
          action: 'Analyst investigation note recorded',
          detail: newNote.trim(),
          kind: 'analyst_note',
        },
      ],
    });
    setNewNote('');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Investigation Studio"
        subtitle="Manage active security cases, linked evidence artifacts, and chronological incident timelines."
        actions={
          <div className="flex items-center gap-1 bg-[#11151E] border border-[#1E2636] rounded-md p-1">
            {(['all', 'open', 'in_progress', 'contained', 'closed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-sky-500/18 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {st === 'all' ? 'All Cases' : STATUS_LABELS[st].label}
              </button>
            ))}
          </div>
        }
      />

      {filteredCases.length === 0 ? (
        <DataPanel>
          <EmptyState
            title="No cases match this status"
            description="Select another case status filter to review active or closed investigations."
            actionLabel="Show All Cases"
            onAction={() => setStatusFilter('all')}
          />
        </DataPanel>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Case List */}
          <DataPanel
            title="Case Queue"
            subtitle={`${filteredCases.length} investigations`}
            className="xl:col-span-4"
            noPadding
          >
            <div className="divide-y divide-[#1E2636]">
              {filteredCases.map((inv) => {
                const isSelected = inv.id === activeCase?.id;
                const statusMeta = STATUS_LABELS[inv.status];
                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => setSelectedId(inv.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-sky-500/10' : 'hover:bg-[#161C28]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-sky-400">
                        {inv.caseNumber} · {inv.priority.toUpperCase()}
                      </span>
                      <SeverityMarker severity={inv.severity} />
                    </div>
                    <div className="mt-1.5 text-xs font-semibold text-slate-100 leading-snug">
                      {inv.title}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                      <span>{inv.assignee}</span>
                      <StatusText tone={statusMeta.tone} label={statusMeta.label} />
                    </div>
                  </button>
                );
              })}
            </div>
          </DataPanel>

          {/* Investigation Detail Workspace */}
          {activeCase && (
            <div className="xl:col-span-8 space-y-4">
              <DataPanel
                title={`${activeCase.caseNumber}: ${activeCase.title}`}
                subtitle={`Created ${formatTimestamp(activeCase.createdAt, timeMode)} · Assignee: ${activeCase.assignee}`}
                headerAction={
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Case priority"
                      value={activeCase.priority}
                      onChange={(e) => handlePriorityChange(e.target.value as InvestigationPriority)}
                      className="h-7 px-2 bg-[#0B0E14] border border-[#242E42] rounded text-xs font-mono text-slate-200 cursor-pointer"
                    >
                      <option value="p1">P1 — Critical</option>
                      <option value="p2">P2 — High</option>
                      <option value="p3">P3 — Medium</option>
                      <option value="p4">P4 — Low</option>
                    </select>
                    <select
                      aria-label="Case status"
                      value={activeCase.status}
                      onChange={(e) => handleStatusChange(e.target.value as InvestigationStatus)}
                      className="h-7 px-2 bg-[#0B0E14] border border-[#242E42] rounded text-xs text-slate-200 cursor-pointer"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="contained">Contained</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                }
              >
                <div className="space-y-4">
                  <p className="text-xs text-slate-300 leading-relaxed">{activeCase.summary}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#1E2636] text-xs">
                    <div>
                      <div className="text-[11px] text-slate-500 mb-1">Affected Hosts & Endpoints</div>
                      <div className="font-mono text-[11px] text-slate-200 space-y-1">
                        {activeCase.affectedHosts.map((h) => (
                          <div key={h}>{h}</div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 mb-1">Affected Identities</div>
                      <div className="font-mono text-[11px] text-slate-200 space-y-1">
                        {activeCase.affectedUsers.map((u) => (
                          <div key={u}>{u}</div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </DataPanel>

              {/* Evidence Panel */}
              <DataPanel
                title="Collected Evidence"
                subtitle="Linked events, threat indicators, and forensic artifacts"
                headerAction={
                  <button
                    type="button"
                    onClick={() => onNavigate('relationship-explorer')}
                    className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    <span>Explore Entity Graph</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                }
                noPadding
              >
                <div className="divide-y divide-[#1E2636]">
                  {activeCase.evidence.map((evd) => (
                    <div
                      key={evd.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono text-sky-400">{evd.referenceId}</span>
                          <span className="font-medium text-slate-200">{evd.label}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{evd.notes}</div>
                        {evd.hash && (
                          <div className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
                            SHA-256: {evd.hash}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0 text-[11px] text-slate-400">
                        <span>{evd.addedBy}</span>
                        {evd.type === 'event' && (
                          <button
                            type="button"
                            onClick={() => onNavigate('event-explorer', evd.referenceId)}
                            className="text-sky-400 hover:text-sky-300 cursor-pointer"
                          >
                            Inspect
                          </button>
                        )}
                        {evd.type === 'indicator' && (
                          <button
                            type="button"
                            onClick={() => onNavigate('threat-intelligence', evd.referenceId)}
                            className="text-sky-400 hover:text-sky-300 cursor-pointer"
                          >
                            View IOC
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </DataPanel>

              {/* Timeline Panel */}
              <DataPanel
                title="Incident Timeline"
                subtitle="Chronological detections, containment actions, and analyst log (prototype state)"
              >
                <div className="space-y-4">
                  <ol className="space-y-3 border-l border-[#242E42] ml-2 pl-4">
                    {activeCase.timeline.map((entry) => (
                      <li key={entry.id} className="relative">
                        <span
                          className={`absolute -left-[21px] top-1.5 w-2 h-2 rounded-[1px] ${
                            entry.kind === 'containment'
                              ? 'bg-emerald-400'
                              : entry.kind === 'detection'
                                ? 'bg-red-400'
                                : 'bg-sky-400'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-medium text-slate-200">{entry.action}</span>
                          <span className="font-mono text-slate-500">
                            {formatTimestamp(entry.timestamp, timeMode)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{entry.detail}</p>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3 text-slate-500" />
                          <span>{entry.actor}</span>
                        </div>
                      </li>
                    ))}
                  </ol>

                  <form
                    onSubmit={handleAddNote}
                    className="pt-3 border-t border-[#1E2636] flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="text"
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder="Append analyst observation to local case timeline..."
                      className="flex-1 h-8 px-3 bg-[#0B0E14] border border-[#1E2636] rounded text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60"
                    />
                    <button
                      type="submit"
                      disabled={!newNote.trim()}
                      className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded text-xs font-medium bg-sky-500/15 border border-sky-500/35 text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Note (Demo)</span>
                    </button>
                  </form>
                </div>
              </DataPanel>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
