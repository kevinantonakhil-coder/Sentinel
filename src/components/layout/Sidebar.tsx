import { ChevronLeft, ChevronRight, Shield, X } from 'lucide-react';
import { PageId } from '../../types/sentinel';
import { NAV_SECTIONS } from './navigationConfig';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (page: PageId) => {
    onNavigate(page);
    onCloseMobile();
  };

  const navContent = (isCollapsed: boolean) => (
    <div className="flex flex-col h-full bg-[#0E121A] border-r border-[#1E2636] select-none">
      {/* Brand header */}
      <div className="h-14 px-3.5 flex items-center justify-between border-b border-[#1E2636] shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('command-center')}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-500 rounded"
        >
          <div className="w-7 h-7 rounded bg-sky-500/15 border border-sky-500/35 flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-sky-400" />
          </div>
          {!isCollapsed && (
            <span className="font-display text-sm font-bold tracking-[0.08em] text-slate-100 whitespace-nowrap">
              SENTINEL
            </span>
          )}
        </button>

        {/* Mobile close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-400 hover:text-slate-200 rounded hover:bg-[#182030] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Desktop collapse button */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex p-1 text-slate-400 hover:text-slate-200 rounded hover:bg-[#182030] transition-colors cursor-pointer"
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-5" aria-label="Primary navigation">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            {!isCollapsed ? (
              <div className="px-2.5 mb-1.5 text-[11px] font-medium tracking-wide text-slate-500">
                {section.title}
              </div>
            ) : (
              <div className="mx-2 mb-2 border-t border-[#1E2636]" aria-hidden="true" />
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      title={isCollapsed ? item.label : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-sky-500/12 text-sky-300 border border-sky-500/25'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-[#161C28] border border-transparent'
                      } ${isCollapsed ? 'justify-center px-0' : ''}`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-sky-400' : 'text-slate-400'
                        }`}
                      />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom prototype indicator (honest, quiet, no fake telemetry) */}
      {!isCollapsed && (
        <div className="px-4 py-3 border-t border-[#1E2636] text-[11px] text-slate-500 shrink-0">
          <div className="font-medium text-slate-400">Frontend Prototype</div>
          <div className="mt-0.5">Synthetic demonstration dataset</div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-150 ${
          collapsed ? 'w-16' : 'w-[244px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(collapsed)}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-64 max-w-[82vw] h-full z-10">{navContent(false)}</div>
        </div>
      )}
    </>
  );
}
