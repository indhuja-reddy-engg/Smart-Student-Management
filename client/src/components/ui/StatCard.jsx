import { cn } from '../../lib/cn';
import { ChevronDownIcon } from '../icons';

const tones = {
  brand: 'bg-brand-50 text-brand-700',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-700',
  danger: 'bg-rose-50 text-rose-700',
  info: 'bg-sky-50 text-sky-700',
};

/**
 * One number per card, with a label, an icon and an optional trend.
 * Use four of these in a row at the top of a dashboard.
 */
export default function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'brand',
  change,
  changeTone = 'up',
  className,
}) {
  return (
    <article
      className={cn(
        'rounded-xl border border-line bg-white p-5 shadow-card transition-shadow hover:shadow-float',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        {icon && (
          <span
            className={cn(
              'grid h-9 w-9 place-items-center rounded-lg',
              tones[tone] || tones.brand
            )}
          >
            {icon}
          </span>
        )}
      </div>

      <p className="mt-3 text-2xl font-semibold tracking-tight text-ink">{value}</p>

      <div className="mt-2 flex items-center gap-2 text-xs">
        {change && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 font-medium',
              changeTone === 'down' ? 'text-rose-600' : 'text-emerald-600'
            )}
          >
            <ChevronDownIcon
              size={14}
              className={cn(changeTone === 'down' ? '' : 'rotate-180')}
            />
            {change}
          </span>
        )}
        {hint && <span className="text-muted">{hint}</span>}
      </div>
    </article>
  );
}
