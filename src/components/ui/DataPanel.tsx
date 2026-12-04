import { ReactNode } from 'react';

interface DataPanelProps {
  title?: string;
  subtitle?: string;
  headerAction?: ReactNode;
  children: ReactNode;
  className?: string;
  noPadding?: boolean;
}

export function DataPanel({
  title,
  subtitle,
  headerAction,
  children,
  className = '',
  noPadding = false,
}: DataPanelProps) {
  return (
    <section
      className={`bg-[#11151E] border border-[#1E2636] rounded-md flex flex-col ${className}`}
    >
      {(title || headerAction) && (
        <div className="px-4 py-3 border-b border-[#1E2636] flex items-center justify-between gap-4">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-semibold text-slate-100 truncate">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-slate-400 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>
      )}
      <div className={noPadding ? '' : 'p-4'}>{children}</div>
    </section>
  );
}
