import { cn } from '../../lib/cn';

const base =
  'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

const variants = {
  primary: 'bg-brand-700 text-paper shadow-sm hover:bg-brand-800 active:bg-brand-900',
  secondary: 'bg-navy-800 text-paper hover:bg-navy-700',
  outline:
    'border border-line bg-paper text-navy-800 shadow-sm hover:border-brand-300 hover:bg-brand-50/60',
  ghost: 'text-muted hover:bg-navy-100/70 hover:text-ink',
  soft: 'bg-brand-50 text-brand-800 hover:bg-brand-100',
  danger: 'bg-rose-700 text-paper shadow-sm hover:bg-rose-800',
  link: 'text-brand-700 underline-offset-4 hover:underline',
};

const sizes = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-5 text-base',
  icon: 'h-10 w-10',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  leftIcon = null,
  rightIcon = null,
  className,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        leftIcon
      )}
      {children}
      {!loading && rightIcon}
    </button>
  );
}
