import { Severity } from '../../types/sentinel';

interface SeverityMarkerProps {
  severity: Severity;
  className?: string;
}

const SEVERITY_META: Record<
  Severity,
  { label: string; squareClass: string; textClass: string }
> = {
  critical: {
    label: 'Critical',
    squareClass: 'bg-red-500',
    textClass: 'text-red-400',
  },
  high: {
    label: 'High',
    squareClass: 'bg-orange-500',
    textClass: 'text-orange-400',
  },
  medium: {
    label: 'Medium',
    squareClass: 'bg-amber-400',
    textClass: 'text-amber-300',
  },
  low: {
    label: 'Low',
    squareClass: 'bg-sky-400',
    textClass: 'text-sky-400',
  },
  info: {
    label: 'Info',
    squareClass: 'bg-slate-400',
    textClass: 'text-slate-400',
  },
};

export function SeverityMarker({ severity, className = '' }: SeverityMarkerProps) {
  const meta = SEVERITY_META[severity];
  return (
    <span
      className={`inline-flex items-center gap-2 text-xs font-medium whitespace-nowrap shrink-0 ${meta.textClass} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${meta.squareClass}`} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
