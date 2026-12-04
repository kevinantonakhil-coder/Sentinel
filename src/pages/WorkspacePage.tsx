import { FormEvent, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Workspace, WorkspaceUser } from '../types/sentinel';
import { DataPanel } from '../components/ui/DataPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusText } from '../components/ui/StatusText';

interface WorkspacePageProps {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  onSelectWorkspace: (id: string) => void;
  users: WorkspaceUser[];
  onAddUser: (user: WorkspaceUser) => void;
}

export function WorkspacePage({
  workspaces,
  activeWorkspaceId,
  onSelectWorkspace,
  users,
  onAddUser,
}: WorkspacePageProps) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceUser['role']>('SOC Analyst');

  const handleInvite = (e: FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    const namePart = inviteEmail.split('@')[0].replace(/[._-]/g, ' ');
    onAddUser({
      id: `USR-${Date.now()}`,
      name: namePart || 'New Analyst',
      email: inviteEmail.trim(),
      role: inviteRole,
      status: 'invited',
      lastActive: 'Pending invite',
      mfaEnabled: false,
    });
    setInviteEmail('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Workspace"
        subtitle="Manage security tenants, retention scopes, analyst roster, and role assignments."
      />

      {/* Tenant Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {workspaces.map((ws) => {
          const isCurrent = ws.id === activeWorkspaceId;
          return (
            <DataPanel key={ws.id} className={isCurrent ? 'border-sky-500/40' : ''}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">{ws.name}</h3>
                  <div className="text-xs text-slate-400 mt-0.5">{ws.tier}</div>
                </div>
                {isCurrent ? (
                  <StatusText tone="sky" label="Active Scope" />
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectWorkspace(ws.id)}
                    className="text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    Switch
                  </button>
                )}
              </div>
              <dl className="mt-4 pt-3 border-t border-[#1E2636] grid grid-cols-3 gap-2 text-xs">
                <div>
                  <dt className="text-[11px] text-slate-500">Region</dt>
                  <dd className="font-mono text-slate-200 mt-0.5">{ws.region}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Retention</dt>
                  <dd className="font-mono text-slate-200 mt-0.5">{ws.retentionDays}d</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Analysts</dt>
                  <dd className="font-mono text-slate-200 mt-0.5">{ws.activeAnalysts}</dd>
                </div>
              </dl>
            </DataPanel>
          );
        })}
      </div>

      {/* User Management */}
      <DataPanel
        title="Workspace Members"
        subtitle="Analyst access roster (local prototype state)"
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E2636] text-[11px] font-medium text-slate-400">
                <th className="py-2.5 px-4">User</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">MFA</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Last Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2636] text-xs">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#161C28]">
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-slate-200">{u.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">{u.email}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">{u.role}</td>
                  <td className="py-2.5 px-3">
                    <StatusText
                      tone={u.mfaEnabled ? 'emerald' : 'amber'}
                      label={u.mfaEnabled ? 'Enforced' : 'Pending'}
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusText
                      tone={
                        u.status === 'active'
                          ? 'emerald'
                          : u.status === 'invited'
                            ? 'sky'
                            : 'red'
                      }
                      label={u.status}
                    />
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-[11px] text-slate-400">
                    {u.lastActive}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form
          onSubmit={handleInvite}
          className="p-4 border-t border-[#1E2636] flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center"
        >
          <input
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="analyst@organization.com"
            className="flex-1 h-8 px-3 bg-[#0B0E14] border border-[#1E2636] rounded text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60"
          />
          <select
            aria-label="Invited user role"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as WorkspaceUser['role'])}
            className="h-8 px-2.5 bg-[#0B0E14] border border-[#1E2636] rounded text-xs text-slate-200 cursor-pointer"
          >
            <option value="SOC Analyst">SOC Analyst</option>
            <option value="Lead Analyst">Lead Analyst</option>
            <option value="Detection Engineer">Detection Engineer</option>
            <option value="Security Admin">Security Admin</option>
            <option value="Read-Only Auditor">Read-Only Auditor</option>
          </select>
          <button
            type="submit"
            disabled={!inviteEmail.trim()}
            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded text-xs font-medium bg-sky-500/18 border border-sky-500/35 text-sky-300 hover:bg-sky-500/28 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Member (Demo)</span>
          </button>
        </form>
      </DataPanel>
    </div>
  );
}
