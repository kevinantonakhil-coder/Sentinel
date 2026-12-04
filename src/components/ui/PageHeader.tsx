import { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  actions?: ReactNode;
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-5 border-b border-[#1E2636]">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-slate-100 text-balance">
          {title}
        </h1>
        <p className="mt-1 text-sm text-slate-400 max-w-3xl">{subtitle}</p>
      </div>
      {actions && (
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">{actions}</div>
      )}
    </div>
  );
}
