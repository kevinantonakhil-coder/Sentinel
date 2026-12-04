import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { AuditEntry } from '../types/sentinel';
import { formatTimestamp } from '../utils/formatters';
import { DataPanel } from '../components/ui/DataPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusText } from '../components/ui/StatusText';

interface AdministrationPageProps {
  auditEntries: AuditEntry[];
  timeMode: 'utc' | 'local';
}

const ROLE_MATRIX = [
  {
    capability: 'Inspect Events & Threat Indicators',
    admin: 'Full',
    lead: 'Full',
    analyst: 'Full',
    engineer: 'Full',
    auditor: 'Read-Only',
  },
  {
    capability: 'Manage & Close Investigations',
    admin: 'Full',
    lead: 'Full',
    analyst: 'Assign / Update',
    engineer: 'Read-Only',
    auditor: 'Read-Only',
  },
  {
    capability: 'Create & Deploy Detection Rules',
    admin: 'Full',
    lead: 'Review',
    analyst: 'Sandbox Only',
    engineer: 'Full',
    auditor: 'None',
  },
  {
    capability: 'Manage Workspace Users & Retention',
    admin: 'Full',
    lead: 'None',
    analyst: 'None',
    engineer: 'None',
    auditor: 'Audit View',
  },
];

export function AdministrationPage({ auditEntries, timeMode }: AdministrationPageProps) {
  const [auditSearch, setAuditSearch] = useState('');

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditEntries;
    return auditEntries.filter((a) =>
      `${a.id} ${a.actor} ${a.action} ${a.target} ${a.sourceIp}`.toLowerCase().includes(q),
    );
  }, [auditEntries, auditSearch]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Administration"
        subtitle="Role-based access control matrix and platform security audit trail."
      />

      <DataPanel
        title="Role & Permission Matrix"
        subtitle="Planned RBAC enforcement model for backend authorization layer"
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E2636] text-[11px] font-medium text-slate-400">
                <th className="py-2.5 px-4">Capability</th>
                <th className="py-2.5 px-3">Security Admin</th>
                <th className="py-2.5 px-3">Lead Analyst</th>
                <th className="py-2.5 px-3">SOC Analyst</th>
                <th className="py-2.5 px-3">Detection Engineer</th>
                <th className="py-2.5 px-4">Read-Only Auditor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2636] text-xs">
              {ROLE_MATRIX.map((row) => (
                <tr key={row.capability} className="hover:bg-[#161C28]">
                  <td className="py-2.5 px-4 font-medium text-slate-200">{row.capability}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-emerald-400">{row.admin}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-300">{row.lead}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-300">{row.analyst}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-300">{row.engineer}</td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-400">{row.auditor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataPanel>

      <DataPanel
        title="Platform Audit History"
        subtitle="Recorded administrative and analyst control-plane actions (synthetic)"
        headerAction={
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Filter audit events..."
              className="w-full h-7 pl-8 pr-2.5 bg-[#0B0E14] border border-[#1E2636] rounded text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60"
            />
          </div>
        }
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E2636] text-[11px] font-medium text-slate-400">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Target</th>
                <th className="py-2.5 px-4">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2636] text-xs">
              {filteredAudit.map((entry) => (
                <tr key={entry.id} className="hover:bg-[#161C28]">
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                    {formatTimestamp(entry.timestamp, timeMode)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-200">
                    {entry.actor}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-sky-300">
                    {entry.action}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-300">
                    {entry.target}
                  </td>
                  <td className="py-2.5 px-4">
                    <StatusText
                      tone={entry.outcome === 'allowed' ? 'emerald' : 'red'}
                      label={entry.outcome}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataPanel>
    </div>
  );
}
