interface StatusTextProps {
  tone: 'emerald' | 'amber' | 'red' | 'sky' | 'slate';
  label: string;
}

const TONE_MAP = {
  emerald: 'text-emerald-400',
  amber: 'text-amber-300',
  red: 'text-red-400',
  sky: 'text-sky-400',
  slate: 'text-slate-400',
};

const SQUARE_MAP = {
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  red: 'bg-red-500',
  sky: 'bg-sky-400',
  slate: 'bg-slate-500',
};

export function StatusText({ tone, label }: StatusTextProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${TONE_MAP[tone]}`}>
      <span className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${SQUARE_MAP[tone]}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
