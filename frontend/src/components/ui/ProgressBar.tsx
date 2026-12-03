interface Props {
  /** current amount */
  value: number;
  /** target amount; the bar is full at `value >= max` */
  max: number;
  /** accessible name, e.g. "Protein hôm nay" */
  label: string;
  /** Tailwind background class for the fill, e.g. "bg-protein" */
  colorClass?: string;
  /** split the track into this many cells (e.g. 7 for the days of a week) instead of one smooth bar */
  segments?: number;
  className?: string;
}

/** Linear progress for side-by-side comparisons (macros, water, sessions). Over-target is clamped to full. */
export default function ProgressBar({ value, max, label, colorClass = 'bg-primary', segments, className = '' }: Props) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const aria = {
    role: 'progressbar',
    'aria-valuemin': 0,
    'aria-valuemax': Math.round(max),
    'aria-valuenow': Math.round(Math.min(value, max)),
    'aria-label': label,
  } as const;

  if (segments) {
    const filled = Math.round(ratio * segments);
    return (
      <div {...aria} className={`flex h-2 gap-1 ${className}`}>
        {Array.from({ length: segments }, (_, i) => (
          <span key={i} className={`flex-1 rounded-full ${i < filled ? colorClass : 'bg-muted/60'}`} />
        ))}
      </div>
    );
  }
  return (
    <div {...aria} className={`h-2 overflow-hidden rounded-full bg-muted/60 ${className}`}>
      <div className={`h-full rounded-full transition-[width] duration-700 ${colorClass}`} style={{ width: `${ratio * 100}%` }} />
    </div>
  );
}
