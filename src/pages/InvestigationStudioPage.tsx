import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Download, ExternalLink, Plus, ShieldCheck, X } from 'lucide-react';
import {
  EvidenceItem,
  Investigation,
  InvestigationPriority,
  InvestigationStatus,
  PageId,
  Severity,
} from '../types/sentinel';
import { exportInvestigationReport } from '../utils/export';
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
  onCreateInvestigation: (created: Investigation) => void;
  onNavigate: (page: PageId, entityId?: string) => void;
}

const STATUS_LABELS: Record<
  InvestigationStatus,
  { label: string; tone: 'sky' | 'amber' | 'emerald' | 'slate' }
> = {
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
  onCreateInvestigation,
  onNavigate,
}: InvestigationStudioPageProps) {
  const [statusFilter, setStatusFilter] = useState<InvestigationStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedCaseId ?? investigations[0]?.id ?? '',
  );
  const [newNote, setNewNote] = useState('');

  // Create Case Drawer/Form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newSeverity, setNewSeverity] = useState<Severity>('high');
  const [newPriority, setNewPriority] = useState<InvestigationPriority>('p2');

  // Attach Custom Evidence Form
  const [showEvidenceForm, setShowEvidenceForm] = useState(false);
  const [evdLabel, setEvdLabel] = useState('');
  const [evdRef, setEvdRef] = useState('');
  const [evdType, setEvdType] = useState<EvidenceItem['type']>('artifact');
  const [evdNotes, setEvdNotes] = useState('');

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
          actor: 'Elena Vance',
          action: `Status changed to ${STATUS_LABELS[status].label}`,
          detail: 'Updated in browser session state.',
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
          actor: 'Elena Vance',
          action: 'Analyst investigation note recorded',
          detail: newNote.trim(),
          kind: 'analyst_note',
        },
      ],
    });
    setNewNote('');
  };

  const handleCreateCase = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const nextNum = 43 + investigations.length;
    const id = `INV-2026-0${nextNum}`;
    const created: Investigation = {
      id,
      caseNumber: `CASE-0${nextNum}`,
      title: newTitle.trim(),
      summary: newSummary.trim() || 'Analyst-initiated investigation.',
      status: 'open',
      priority: newPriority,
      severity: newSeverity,
      assignee: 'Elena Vance',
      workspaceId: 'ws-global-soc',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      affectedHosts: [],
      affectedUsers: [],
      relatedEventIds: [],
      relatedIndicatorIds: [],
      evidence: [],
      timeline: [
        {
          id: `TL-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: 'Elena Vance',
          action: 'Investigation opened',
          detail: 'Case created manually from Investigation Studio.',
          kind: 'analyst_note',
        },
      ],
    };
    onCreateInvestigation(created);
    setSelectedId(created.id);
    setShowCreateForm(false);
    setNewTitle('');
    setNewSummary('');
  };

  const handleAddEvidence = (e: FormEvent) => {
    e.preventDefault();
    if (!activeCase || !evdLabel.trim()) return;
    const item: EvidenceItem = {
      id: `EVD-${Date.now()}`,
      type: evdType,
      label: evdLabel.trim(),
      referenceId: evdRef.trim() || `ART-${Math.floor(1000 + Math.random() * 9000)}`,
      addedBy: 'Elena Vance',
      addedAt: new Date().toISOString(),
      notes: evdNotes.trim() || 'Attached manually during investigation triage.',
    };
    onUpdateInvestigation({
      ...activeCase,
      updatedAt: new Date().toISOString(),
      evidence: [...activeCase.evidence, item],
      timeline: [
        ...activeCase.timeline,
        {
          id: `TL-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: 'Elena Vance',
          action: `Evidence attached (${item.referenceId})`,
          detail: item.label,
          kind: 'enrichment',
        },
      ],
    });
    setEvdLabel('');
    setEvdRef('');
    setEvdNotes('');
    setShowEvidenceForm(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Investigation Studio"
        subtitle="Manage active security cases, linked evidence artifacts, case exports, and chronological timelines."
        actions={
          <div className="flex flex-wrap items-center gap-2">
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
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-sky-500/18 border border-sky-500/40 text-sky-300 hover:bg-sky-500/28 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Case</span>
            </button>
          </div>
        }
      />

      {showCreateForm && (
        <DataPanel
          title="Open New Investigation"
          headerAction={
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-slate-400 hover:text-slate-200 cursor-pointer"
              aria-label="Close new case form"
            >
              <X className="w-4 h-4" />
            </button>
          }
        >
          <form onSubmit={handleCreateCase} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">Case Title</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Unusual Service Account Token Replay"
                  className="w-full h-8 px-2.5 bg-[#0B0E14] border border-[#1E2636] rounded text-slate-200 focus:outline-none focus:border-sky-500/60"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Severity</label>
                <select
                  value={newSeverity}
                  onChange={(e) => setNewSeverity(e.target.value as Severity)}
                  className="w-full h-8 px-2 bg-[#0B0E14] border border-[#1E2636] rounded text-slate-200"
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Priority</label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as InvestigationPriority)}
                  className="w-full h-8 px-2 bg-[#0B0E14] border border-[#1E2636] rounded text-slate-200"
                >
                  <option value="p1">P1 — Critical</option>
                  <option value="p2">P2 — High</option>
                  <option value="p3">P3 — Medium</option>
                  <option value="p4">P4 — Low</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Initial Summary</label>
              <textarea
                rows={2}
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="Describe initial trigger indicators, scope, and containment objectives..."
                className="w-full p-2.5 bg-[#0B0E14] border border-[#1E2636] rounded text-slate-200 focus:outline-none focus:border-sky-500/60"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="px-3 py-1.5 rounded bg-[#161C28] border border-[#252F42] text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 font-medium cursor-pointer"
              >
                Create Case
              </button>
            </div>
          </form>
        </DataPanel>
      )}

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
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => exportInvestigationReport(activeCase)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 bg-[#0B0E14] border border-[#242E42] rounded text-xs text-slate-200 hover:bg-[#161C28] cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>Export JSON</span>
                    </button>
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
                        {activeCase.affectedHosts.length > 0 ? (
                          activeCase.affectedHosts.map((h) => <div key={h}>{h}</div>)
                        ) : (
                          <div className="text-slate-500">None recorded</div>
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 mb-1">Affected Identities</div>
                      <div className="font-mono text-[11px] text-slate-200 space-y-1">
                        {activeCase.affectedUsers.length > 0 ? (
                          activeCase.affectedUsers.map((u) => <div key={u}>{u}</div>)
                        ) : (
                          <div className="text-slate-500">None recorded</div>
                        )}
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
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowEvidenceForm((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Evidence</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('relationship-explorer')}
                      className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-slate-100 cursor-pointer"
                    >
                      <span>Entity Graph</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                }
                noPadding
              >
                {showEvidenceForm && (
                  <form
                    onSubmit={handleAddEvidence}
                    className="p-4 border-b border-[#1E2636] bg-[#0B0E14] space-y-2.5 text-xs"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={evdType}
                        onChange={(e) => setEvdType(e.target.value as EvidenceItem['type'])}
                        className="h-8 px-2 bg-[#11151E] border border-[#1E2636] rounded text-slate-200"
                      >
                        <option value="artifact">Artifact</option>
                        <option value="event">Event</option>
                        <option value="indicator">Indicator</option>
                        <option value="host_snapshot">Host Snapshot</option>
                      </select>
                      <input
                        type="text"
                        required
                        value={evdLabel}
                        onChange={(e) => setEvdLabel(e.target.value)}
                        placeholder="Evidence title..."
                        className="h-8 px-2.5 bg-[#11151E] border border-[#1E2636] rounded text-slate-200"
                      />
                      <input
                        type="text"
                        value={evdRef}
                        onChange={(e) => setEvdRef(e.target.value)}
                        placeholder="Reference ID (e.g. EVT-94821)"
                        className="h-8 px-2.5 bg-[#11151E] border border-[#1E2636] rounded font-mono text-slate-200"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={evdNotes}
                        onChange={(e) => setEvdNotes(e.target.value)}
                        placeholder="Analyst notes..."
                        className="flex-1 h-8 px-2.5 bg-[#11151E] border border-[#1E2636] rounded text-slate-200"
                      />
                      <button
                        type="submit"
                        className="h-8 px-3 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 font-medium cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                )}

                {activeCase.evidence.length === 0 ? (
                  <div className="px-4 py-6 text-xs text-slate-400">
                    No evidence artifacts attached yet. Use Add Evidence above or attach directly from Event Explorer.
                  </div>
                ) : (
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
                )}
              </DataPanel>

              {/* Timeline Panel */}
              <DataPanel
                title="Incident Timeline"
                subtitle="Chronological detections, containment actions, and analyst log"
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
                      placeholder="Append analyst observation to case timeline..."
                      className="flex-1 h-8 px-3 bg-[#0B0E14] border border-[#1E2636] rounded text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60"
                    />
                    <button
                      type="submit"
                      disabled={!newNote.trim()}
                      className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded text-xs font-medium bg-sky-500/15 border border-sky-500/35 text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Note</span>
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
