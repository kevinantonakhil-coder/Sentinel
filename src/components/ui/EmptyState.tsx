import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

interface EmptyStateProps {
  variant?: 'empty' | 'error';
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  variant = 'empty',
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  const Icon = variant === 'error' ? AlertTriangle : Inbox;
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
      <div
        className={`w-10 h-10 rounded-md border flex items-center justify-center mb-3 ${
          variant === 'error'
            ? 'border-red-500/30 bg-red-500/10 text-red-400'
            : 'border-[#252F42] bg-[#161B26] text-slate-400'
        }`}
      >
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      <p className="mt-1 text-xs text-slate-400 max-w-md leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#182030] border border-[#2B374D] text-slate-200 hover:bg-[#1F293D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}
