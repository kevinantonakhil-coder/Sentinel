import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  Menu,
  Search,
  User,
} from 'lucide-react';
import { PageId, SystemNotification, Workspace } from '../../types/sentinel';
import { SeverityMarker } from '../ui/SeverityMarker';
import { PAGE_METADATA } from './navigationConfig';

interface TopBarProps {
  activePage: PageId;
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
  workspaces: Workspace[];
  activeWorkspaceId: string;
  onSelectWorkspace: (id: string) => void;
  notifications: SystemNotification[];
  onMarkAllNotificationsRead: () => void;
  onNotificationClick: (notif: SystemNotification) => void;
  onNavigate: (page: PageId) => void;
}

export function TopBar({
  activePage,
  onOpenMobileMenu,
  onOpenSearch,
  workspaces,
  activeWorkspaceId,
  onSelectWorkspace,
  notifications,
  onMarkAllNotificationsRead,
  onNotificationClick,
  onNavigate,
}: TopBarProps) {
  const [wsOpen, setWsOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);

  const wsRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const userRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (wsRef.current && !wsRef.current.contains(target)) setWsOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (userRef.current && !userRef.current.contains(target)) setUserOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const meta = PAGE_METADATA[activePage];
  const activeWs =
    activeWorkspaceId === 'all'
      ? { id: 'all', name: 'All Workspaces' }
      : workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#0B0E14]/95 backdrop-blur-sm border-b border-[#1E2636] px-4 lg:px-6 flex items-center justify-between gap-4">
      {/* Left: Mobile drawer button + Contextual Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1.5 text-slate-400 hover:text-slate-100 rounded-md hover:bg-[#161C28] cursor-pointer"
        >
          <Menu className="w-4 h-4" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs min-w-0">
          <span className="hidden sm:inline text-slate-500 whitespace-nowrap">SENTINEL</span>
          <span className="hidden sm:inline text-slate-600" aria-hidden="true">/</span>
          <span className="hidden md:inline text-slate-400 whitespace-nowrap">{meta.section}</span>
          <span className="hidden md:inline text-slate-600" aria-hidden="true">/</span>
          <span className="text-slate-100 font-medium truncate">{meta.title}</span>
        </nav>
      </div>

      {/* Right: Search, Workspace selector, Notifications, User menu */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Global search trigger */}
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex items-center gap-2 h-8 px-2.5 sm:px-3 rounded-md bg-[#11151E] border border-[#1E2636] hover:border-[#2E3A50] text-xs text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <span className="hidden sm:inline">Search events, IOCs, cases</span>
          <span className="sm:hidden">Search</span>
          <kbd className="hidden md:inline-block ml-2 px-1.5 py-0.5 text-[10px] font-mono bg-[#181E2B] text-slate-400 border border-[#252E42] rounded">
            ⌘K
          </kbd>
        </button>

        {/* Workspace selector */}
        <div className="relative" ref={wsRef}>
          <button
            type="button"
            onClick={() => setWsOpen((v) => !v)}
            className="flex items-center gap-2 h-8 px-2.5 rounded-md bg-[#11151E] border border-[#1E2636] hover:border-[#2E3A50] text-xs text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="hidden md:inline max-w-[155px] truncate">{activeWs.name}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          {wsOpen && (
            <div className="absolute right-0 mt-1.5 w-64 bg-[#11151E] border border-[#242E42] rounded-md shadow-xl py-1.5 z-50">
              <div className="px-3 py-1.5 text-[11px] font-medium text-slate-500 border-b border-[#1E2636]">
                Workspace Scope
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectWorkspace('all');
                  setWsOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-[#182030] text-slate-200 cursor-pointer"
              >
                <div>
                  <div className="font-medium">All Workspaces</div>
                  <div className="text-[11px] text-slate-400">Cross-tenant aggregate view</div>
                </div>
                {activeWorkspaceId === 'all' && <Check className="w-3.5 h-3.5 text-sky-400" />}
              </button>
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    onSelectWorkspace(ws.id);
                    setWsOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-[#182030] text-slate-200 cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-medium truncate">{ws.name}</div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      {ws.region} · {ws.retentionDays}d
                    </div>
                  </div>
                  {activeWorkspaceId === ws.id && (
                    <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="System notifications"
            className="relative h-8 w-8 flex items-center justify-center rounded-md bg-[#11151E] border border-[#1E2636] hover:border-[#2E3A50] text-slate-300 hover:text-slate-100 transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded bg-sky-500 text-[10px] font-mono font-semibold text-slate-950 flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-1.5 w-80 sm:w-96 bg-[#11151E] border border-[#242E42] rounded-md shadow-xl z-50">
              <div className="px-3.5 py-2.5 border-b border-[#1E2636] flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-100">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="divide-y divide-[#1E2636] max-h-80 overflow-y-auto">
                {notifications.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => {
                      onNotificationClick(notif);
                      setNotifOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 hover:bg-[#161D2A] transition-colors cursor-pointer ${
                      notif.read ? 'opacity-70' : 'bg-[#141A26]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <SeverityMarker severity={notif.severity} />
                      <span className="text-[11px] text-slate-500 font-mono">{notif.timestamp}</span>
                    </div>
                    <div className="text-xs font-medium text-slate-200">{notif.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                      {notif.detail}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User profile menu */}
        <div className="relative" ref={userRef}>
          <button
            type="button"
            onClick={() => setUserOpen((v) => !v)}
            className="flex items-center gap-2 h-8 px-2.5 rounded-md bg-[#11151E] border border-[#1E2636] hover:border-[#2E3A50] text-xs text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <div className="w-5 h-5 rounded bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-300">
              <User className="w-3 h-3" />
            </div>
            <span className="hidden sm:inline font-medium">Elena Vance</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {userOpen && (
            <div className="absolute right-0 mt-1.5 w-60 bg-[#11151E] border border-[#242E42] rounded-md shadow-xl py-1.5 z-50">
              <div className="px-3 py-2 border-b border-[#1E2636]">
                <div className="text-xs font-semibold text-slate-100">Elena Vance</div>
                <div className="text-[11px] text-slate-400">e.vance@sentinel-soc.io</div>
                <div className="text-[11px] text-sky-400 mt-1">Lead Security Analyst (Demo)</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onNavigate('workspace');
                  setUserOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-xs text-slate-300 hover:bg-[#182030] hover:text-slate-100 cursor-pointer"
              >
                Workspace & Roles
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('settings');
                  setUserOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-xs text-slate-300 hover:bg-[#182030] hover:text-slate-100 cursor-pointer"
              >
                Analyst Preferences
              </button>
              <div className="mt-1 pt-1 border-t border-[#1E2636] px-3 py-1.5 text-[11px] text-slate-500">
                Authentication disabled in prototype
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
