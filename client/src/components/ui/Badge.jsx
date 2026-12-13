import { cn } from '../../lib/cn';

const variants = {
  neutral: 'bg-slate-100 text-slate-700 ring-slate-500/15',
  brand: 'bg-brand-50 text-brand-700 ring-brand-500/20',
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-500/20',
  warning: 'bg-amber-50 text-amber-700 ring-amber-500/20',
  danger: 'bg-rose-50 text-rose-700 ring-rose-500/20',
  info: 'bg-sky-50 text-sky-700 ring-sky-500/20',
};

const dots = {
  neutral: 'bg-slate-500',
  brand: 'bg-brand-500',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-sky-500',
};

const sizes = {
  sm: 'px-2 py-0.5 text-[11px]',
  md: 'px-2.5 py-1 text-xs',
};

/**
 * Use one variant per meaning everywhere:
 * success = present / good, warning = at risk, danger = absent / failed,
 * info = neutral fact, brand = highlighted.
 */
export default function Badge({
  variant = 'neutral',
  size = 'md',
  dot = false,
  className,
  children,
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset',
        variants[variant],
        sizes[size],
        className
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', dots[variant])} />}
      {children}
    </span>
  );
}
