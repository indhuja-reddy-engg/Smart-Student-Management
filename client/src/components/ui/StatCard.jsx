import { cn } from '../../lib/cn';

const tones = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-600/15',
  navy: 'bg-navy-100 text-navy-700 ring-navy-700/10',
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  warning: 'bg-amber-50 text-amber-700 ring-amber-600/15',
  danger: 'bg-rose-50 text-rose-700 ring-rose-600/15',
};

/**
 * One figure per card: a small label, a large serif number and a line of
 * context. `footnote` is the honest line under the number, e.g. the date of
 * the session it was measured on.
 */
export default function StatCard({
  label,
  value,
  hint,
  footnote,
  icon,
  tone = 'brand',
  change,
  changeTone = 'up',
  className,
}) {
  return (
    <article
      className={cn(
        'rounded-card border border-line bg-paper p-5 shadow-card transition-shadow hover:shadow-float',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow">{label}</p>
        {icon && (
          <span
            className={cn(
              'grid h-8 w-8 place-items-center rounded-md ring-1 ring-inset',
              tones[tone] || tones.brand
            )}
          >
            {icon}
          </span>
        )}
      </div>

      <p className="mt-4 font-display text-[30px] font-semibold leading-none tracking-tight text-navy-900 tabular">
        {value}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {typeof change === 'number' && change !== 0 && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 font-semibold',
              changeTone === 'down' ? 'text-rose-700' : 'text-emerald-700'
            )}
          >
            {changeTone === 'down' ? '▼' : '▲'} {Math.abs(change)}%
          </span>
        )}
        {hint && <span className="text-muted">{hint}</span>}
      </div>

      {footnote && (
        <p className="mt-2 border-t border-line pt-2 text-[11px] text-muted">{footnote}</p>
      )}
    </article>
  );
}
