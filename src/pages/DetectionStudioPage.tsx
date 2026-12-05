import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Play, Plus, Search, X } from 'lucide-react';
import {
  DetectionRule,
  EventCategory,
  PageId,
  RuleStatus,
  SecurityEvent,
  Severity,
} from '../types/sentinel';
import { DataPanel } from '../components/ui/DataPanel';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { SeverityMarker } from '../components/ui/SeverityMarker';
import { StatusText } from '../components/ui/StatusText';

interface DetectionStudioPageProps {
  rules: DetectionRule[];
  events: SecurityEvent[];
  initialSelectedRuleId?: string | null;
  onUpdateRule: (rule: DetectionRule) => void;
  onCreateRule: (rule: DetectionRule) => void;
  onNavigate: (page: PageId, entityId?: string) => void;
}

const RULE_STATUS_META: Record<RuleStatus, { label: string; tone: 'emerald' | 'amber' | 'slate' }> = {
  active: { label: 'Active', tone: 'emerald' },
  testing: { label: 'Testing', tone: 'amber' },
  disabled: { label: 'Disabled', tone: 'slate' },
};

export function DetectionStudioPage({
  rules,
  events,
  initialSelectedRuleId,
  onUpdateRule,
  onCreateRule,
  onNavigate,
}: DetectionStudioPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RuleStatus | 'all'>('all');
  const [selectedRuleId, setSelectedRuleId] = useState<string>(
    initialSelectedRuleId ?? rules[0]?.id ?? '',
  );
  const [draftQuery, setDraftQuery] = useState('');
  const [draftThreshold, setDraftThreshold] = useState('');
  const [draftWindow, setDraftWindow] = useState(10);
  const [testResults, setTestResults] = useState<SecurityEvent[] | null>(null);
  const [configSavedNotice, setConfigSavedNotice] = useState(false);

  // Create Rule Form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newSeverity, setNewSeverity] = useState<Severity>('high');
  const [newCategory, setNewCategory] = useState<EventCategory>('Authentication');
  const [newMitre, setNewMitre] = useState('T1078 — Valid Accounts');
  const [newActionMatch, setNewActionMatch] = useState('');

  useEffect(() => {
    if (initialSelectedRuleId) {
      setSelectedRuleId(initialSelectedRuleId);
    }
  }, [initialSelectedRuleId]);

  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rules.filter((rule) => {
      if (statusFilter !== 'all' && rule.status !== statusFilter) return false;
      if (q) {
        const hay = `${rule.id} ${rule.name} ${rule.description} ${rule.mitreTechnique} ${rule.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rules, searchQuery, statusFilter]);

  const activeRule = useMemo(
    () =>
      filteredRules.find((r) => r.id === selectedRuleId) ??
      rules.find((r) => r.id === selectedRuleId) ??
      filteredRules[0] ??
      null,
    [filteredRules, rules, selectedRuleId],
  );

  useEffect(() => {
    if (activeRule) {
      setDraftQuery(activeRule.queryLogic);
      setDraftThreshold(activeRule.threshold);
      setDraftWindow(activeRule.windowMinutes);
      setTestResults(null);
      setConfigSavedNotice(false);
    }
  }, [activeRule?.id]);

  const handleRunRuleTest = () => {
    if (!activeRule) return;
    const matched = events.filter((evt) => {
      if (evt.ruleId === activeRule.id) return true;
      return activeRule.conditions.every((cond) => {
        const val = cond.value.toLowerCase();
        if (cond.field === 'category') return evt.category.toLowerCase() === val;
        if (cond.field === 'action') return evt.action.toLowerCase().includes(val);
        if (cond.field === 'outcome') return evt.outcome.toLowerCase() === val;
        if (cond.field === 'target.resource') return evt.target.resource.toLowerCase().includes(val);
        if (cond.field.startsWith('normalizedFields.')) {
          const key = cond.field.replace('normalizedFields.', '');
          const fieldVal = String(evt.normalizedFields[key] ?? '').toLowerCase();
          if (cond.operator === 'in') {
            return val.split(',').some((item) => fieldVal === item.trim());
          }
          if (cond.operator === 'greater_than') {
            return Number(evt.normalizedFields[key] ?? 0) > Number(cond.value);
          }
          return fieldVal.includes(val);
        }
        return false;
      });
    });
    setTestResults(matched);
  };

  const handleSavePrototypeConfig = () => {
    if (!activeRule) return;
    onUpdateRule({
      ...activeRule,
      queryLogic: draftQuery,
      threshold: draftThreshold,
      windowMinutes: draftWindow,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setConfigSavedNotice(true);
    setTimeout(() => setConfigSavedNotice(false), 1800);
  };

  const handleCreateRule = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const id = `RULE-${110 + rules.length}`;
    const actionTrim = newActionMatch.trim();
    const conditions: DetectionRule['conditions'] = [
      { field: 'category', operator: 'equals', value: newCategory },
      ...(actionTrim
        ? [{ field: 'action', operator: 'contains' as const, value: actionTrim }]
        : []),
    ];
    const created: DetectionRule = {
      id,
      name: newName.trim(),
      description: newDesc.trim() || `Detects ${newCategory} activity matching rule conditions.`,
      severity: newSeverity,
      status: 'testing',
      category: newCategory,
      mitreTechnique: newMitre.trim() || 'T1078 — Valid Accounts',
      author: 'Elena Vance',
      updatedAt: new Date().toISOString().slice(0, 10),
      hitCount24h: 0,
      falsePositiveRate: 'Pending',
      queryLogic: `category == "${newCategory}"${actionTrim ? ` AND action CONTAINS "${actionTrim}"` : ''}`,
      conditions,
      threshold: '1 match',
      windowMinutes: 10,
    };
    onCreateRule(created);
    setSelectedRuleId(created.id);
    setShowCreateForm(false);
    setNewName('');
    setNewDesc('');
    setNewActionMatch('');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Detection Studio"
        subtitle="Create, configure, and test correlation rules against live normalized events in browser memory."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-[#11151E] border border-[#1E2636] rounded-md p-1">
              {(['all', 'active', 'testing', 'disabled'] as const).map((st) => (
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
                  {st === 'all' ? 'All Rules' : RULE_STATUS_META[st].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-sky-500/18 border border-sky-500/40 text-sky-300 hover:bg-sky-500/28 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Rule</span>
            </button>
          </div>
        }
      />

      {showCreateForm && (
        <DataPanel
          title="Create Detection Rule"
          headerAction={
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-slate-400 hover:text-slate-200 cursor-pointer"
              aria-label="Close create rule form"
            >
              <X className="w-4 h-4" />
            </button>
          }
        >
          <form onSubmit={handleCreateRule} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">Rule Name</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Suspicious OAuth Refresh Token Replay"
                  className="w-full h-8 px-2.5 bg-[#0B0E14] border border-[#1E2636] rounded text-slate-200"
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
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as EventCategory)}
                  className="w-full h-8 px-2 bg-[#0B0E14] border border-[#1E2636] rounded text-slate-200"
                >
                  <option value="Authentication">Authentication</option>
                  <option value="Cloud IAM">Cloud IAM</option>
                  <option value="Data Access">Data Access</option>
                  <option value="Endpoint">Endpoint</option>
                  <option value="DNS">DNS</option>
                  <option value="Network">Network</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Action Substring Match (optional)</label>
                <input
                  type="text"
                  value={newActionMatch}
                  onChange={(e) => setNewActionMatch(e.target.value)}
                  placeholder="e.g., TokenRefresh"
                  className="w-full h-8 px-2.5 bg-[#0B0E14] border border-[#1E2636] rounded font-mono text-slate-200"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">MITRE Technique</label>
                <input
                  type="text"
                  value={newMitre}
                  onChange={(e) => setNewMitre(e.target.value)}
                  className="w-full h-8 px-2.5 bg-[#0B0E14] border border-[#1E2636] rounded text-slate-200"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Description</label>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Explain attacker behavior and expected response..."
                className="w-full h-8 px-2.5 bg-[#0B0E14] border border-[#1E2636] rounded text-slate-200"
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
                Create Rule (Testing)
              </button>
            </div>
          </form>
        </DataPanel>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Rule Library */}
        <DataPanel
          title="Rule Library"
          subtitle={`${filteredRules.length} detection rules`}
          className="xl:col-span-5"
          noPadding
        >
          <div className="p-3 border-b border-[#1E2636]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search rules, IDs, or MITRE techniques..."
                className="w-full h-8 pl-8 pr-3 bg-[#0B0E14] border border-[#1E2636] rounded text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60"
              />
            </div>
          </div>

          {filteredRules.length === 0 ? (
            <EmptyState
              title="No matching detection rules"
              description="Reset the search query or rule status filter to browse the library."
              actionLabel="Reset Filters"
              onAction={() => {
                setSearchQuery('');
                setStatusFilter('all');
              }}
            />
          ) : (
            <div className="divide-y divide-[#1E2636] max-h-[620px] overflow-y-auto">
              {filteredRules.map((rule) => {
                const selected = rule.id === activeRule?.id;
                const st = RULE_STATUS_META[rule.status];
                return (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => setSelectedRuleId(rule.id)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      selected ? 'bg-sky-500/10' : 'hover:bg-[#161C28]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-slate-400">
                        {rule.id} · {rule.category}
                      </span>
                      <SeverityMarker severity={rule.severity} />
                    </div>
                    <div className="mt-1 text-xs font-semibold text-slate-100">{rule.name}</div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="truncate pr-2">{rule.mitreTechnique}</span>
                      <StatusText tone={st.tone} label={st.label} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </DataPanel>

        {/* Rule Configuration & Testing */}
        {activeRule && (
          <div className="xl:col-span-7 space-y-4">
            <DataPanel
              title={`${activeRule.id}: ${activeRule.name}`}
              subtitle={`${activeRule.mitreTechnique} · Author: ${activeRule.author}`}
              headerAction={
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Rule status"
                    value={activeRule.status}
                    onChange={(e) =>
                      onUpdateRule({
                        ...activeRule,
                        status: e.target.value as RuleStatus,
                      })
                    }
                    className="h-7 px-2 bg-[#0B0E14] border border-[#242E42] rounded text-xs text-slate-200 cursor-pointer"
                  >
                    <option value="active">Active</option>
                    <option value="testing">Testing</option>
                    <option value="disabled">Disabled</option>
                  </select>
                  <select
                    aria-label="Rule severity"
                    value={activeRule.severity}
                    onChange={(e) =>
                      onUpdateRule({
                        ...activeRule,
                        severity: e.target.value as Severity,
                      })
                    }
                    className="h-7 px-2 bg-[#0B0E14] border border-[#242E42] rounded text-xs text-slate-200 cursor-pointer"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              }
            >
              <div className="space-y-4">
                <p className="text-xs text-slate-300 leading-relaxed">{activeRule.description}</p>

                <div className="grid grid-cols-3 gap-3 py-2.5 px-3 bg-[#0B0E14] border border-[#1E2636] rounded text-xs">
                  <div>
                    <div className="text-[11px] text-slate-500">24h Rule Hits</div>
                    <div className="font-mono text-slate-100 mt-0.5 tabular-nums">
                      {activeRule.hitCount24h}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Est. False Positive</div>
                    <div className="font-mono text-slate-100 mt-0.5 tabular-nums">
                      {activeRule.falsePositiveRate}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Last Modified</div>
                    <div className="font-mono text-slate-100 mt-0.5 tabular-nums">
                      {activeRule.updatedAt}
                    </div>
                  </div>
                </div>

                {/* Rule Query & Threshold Configuration */}
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="rule-query-editor"
                      className="block text-[11px] font-medium text-slate-400 mb-1.5"
                    >
                      Correlation Query Expression
                    </label>
                    <textarea
                      id="rule-query-editor"
                      rows={3}
                      value={draftQuery}
                      onChange={(e) => setDraftQuery(e.target.value)}
                      className="w-full p-2.5 bg-[#0B0E14] border border-[#1E2636] rounded font-mono text-xs text-sky-200 focus:outline-none focus:border-sky-500/60"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="rule-threshold"
                        className="block text-[11px] font-medium text-slate-400 mb-1"
                      >
                        Trigger Threshold
                      </label>
                      <input
                        id="rule-threshold"
                        type="text"
                        value={draftThreshold}
                        onChange={(e) => setDraftThreshold(e.target.value)}
                        className="w-full h-8 px-2.5 bg-[#0B0E14] border border-[#1E2636] rounded text-xs font-mono text-slate-200 focus:outline-none focus:border-sky-500/60"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="rule-window"
                        className="block text-[11px] font-medium text-slate-400 mb-1"
                      >
                        Evaluation Window (minutes)
                      </label>
                      <input
                        id="rule-window"
                        type="number"
                        min={1}
                        max={1440}
                        value={draftWindow}
                        onChange={(e) => setDraftWindow(Number(e.target.value) || 5)}
                        className="w-full h-8 px-2.5 bg-[#0B0E14] border border-[#1E2636] rounded text-xs font-mono text-slate-200 focus:outline-none focus:border-sky-500/60"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div className="text-[11px] text-slate-500">
                      {configSavedNotice ? (
                        <span className="text-emerald-400">
                          Rule configuration saved to browser state.
                        </span>
                      ) : (
                        <span>Test structured conditions against workspace events.</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSavePrototypeConfig}
                        className="px-3 py-1.5 text-xs font-medium rounded bg-[#182030] border border-[#2B374D] text-slate-200 hover:bg-[#1F293D] transition-colors cursor-pointer"
                      >
                        Save Draft
                      </button>
                      <button
                        type="button"
                        onClick={handleRunRuleTest}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-sky-500/18 border border-sky-500/40 text-sky-300 hover:bg-sky-500/28 transition-colors cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Run Rule Test</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </DataPanel>

            <DataPanel
              title="Rule Testing Sandbox"
              subtitle="Evaluates structured rule conditions against all workspace and ingested events"
            >
              {testResults === null ? (
                <div className="text-xs text-slate-400 py-4">
                  Click <span className="text-slate-200 font-medium">Run Rule Test</span> to evaluate{' '}
                  <span className="font-mono text-slate-200">{activeRule.id}</span> against{' '}
                  {events.length} events in the current workspace scope.
                </div>
              ) : testResults.length === 0 ? (
                <EmptyState
                  title="0 events matched"
                  description="No events in the current workspace dataset satisfy all structured conditions for this rule."
                />
              ) : (
                <div className="space-y-2">
                  <div className="text-xs text-emerald-400 font-medium">
                    {testResults.length} matching {testResults.length === 1 ? 'event' : 'events'} found
                  </div>
                  <div className="divide-y divide-[#1E2636] border border-[#1E2636] rounded bg-[#0B0E14]">
                    {testResults.map((evt) => (
                      <div
                        key={evt.id}
                        className="px-3 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sky-400">{evt.id}</span>
                            <span className="font-medium text-slate-200">{evt.action}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            {evt.actor.user} · {evt.target.host}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('event-explorer', evt.id)}
                          className="text-xs text-sky-400 hover:text-sky-300 shrink-0 cursor-pointer"
                        >
                          Inspect Event
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </DataPanel>
          </div>
        )}
      </div>
    </div>
  );
}
