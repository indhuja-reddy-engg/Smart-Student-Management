import { cn } from '../../lib/cn';

const variants = {
  neutral: 'bg-sand/60 text-navy-700 ring-navy-700/10',
  navy: 'bg-navy-100 text-navy-800 ring-navy-700/10',
  brand: 'bg-brand-50 text-brand-800 ring-brand-700/20',
  success: 'bg-emerald-50 text-emerald-800 ring-emerald-700/20',
  warning: 'bg-amber-50 text-amber-800 ring-amber-700/20',
  danger: 'bg-rose-50 text-rose-800 ring-rose-700/20',
};

const dots = {
  neutral: 'bg-navy-400',
  navy: 'bg-navy-600',
  brand: 'bg-brand-600',
  success: 'bg-emerald-600',
  warning: 'bg-amber-600',
  danger: 'bg-rose-600',
};

const sizes = {
  sm: 'px-2 py-0.5 text-[11px]',
  md: 'px-2.5 py-1 text-xs',
};

/**
 * Use one variant per meaning everywhere:
 * success = present / good, warning = at risk, danger = absent / failed,
 * brand = the current selection.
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
