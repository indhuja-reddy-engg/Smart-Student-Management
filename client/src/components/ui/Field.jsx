import { cn } from '../../lib/cn';

/**
 * Every input, select and textarea uses this wrapper.
 * That keeps labels, hints and error text in the same place on every form.
 */
export default function Field({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  className,
  children,
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="block text-sm font-medium text-navy-800">
          {label}
          {required && <span className="ml-0.5 text-rose-600">*</span>}
        </label>
      )}

      {children}

      {error ? (
        <p className="text-xs font-medium text-rose-700">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted">{hint}</p>
      )}
    </div>
  );
}
