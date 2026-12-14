import { cn } from '../../lib/cn';

const tones = {
  brand: 'bg-brand-600',
  success: 'bg-emerald-600',
  warning: 'bg-amber-500',
  danger: 'bg-rose-600',
  navy: 'bg-navy-700',
};

/** A thin bar that shows one percentage in a table or a list. */
export default function ProgressBar({ value = 0, tone = 'brand', className }) {
  const width = Math.max(0, Math.min(100, Number(value) || 0));

  return (
    <span className={cn('block h-1.5 w-full overflow-hidden rounded-full bg-sand', className)}>
      <span
        className={cn('block h-full rounded-full transition-all', tones[tone] || tones.brand)}
        style={{ width: `${width}%` }}
      />
    </span>
  );
}
