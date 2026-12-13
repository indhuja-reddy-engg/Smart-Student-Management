import { useId } from 'react';
import Field from './Field';
import { controlClasses } from './controlClasses';
import { cn } from '../../lib/cn';

export default function Input({
  label,
  hint,
  error,
  required,
  id,
  icon = null,
  className,
  wrapperClassName,
  type = 'text',
  ...props
}) {
  const autoId = useId();
  const inputId = id || autoId;

  return (
    <Field
      label={label}
      htmlFor={inputId}
      hint={hint}
      error={error}
      required={required}
      className={wrapperClassName}
    >
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
            {icon}
          </span>
        )}
        <input
          id={inputId}
          type={type}
          aria-invalid={error ? 'true' : undefined}
          className={cn(controlClasses(Boolean(error)), icon && 'pl-10', className)}
          {...props}
        />
      </div>
    </Field>
  );
}
