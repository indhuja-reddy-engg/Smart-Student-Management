import { useId } from 'react';
import Field from './Field';
import { controlClasses } from './controlClasses';
import { cn } from '../../lib/cn';

export default function Select({
  label,
  hint,
  error,
  required,
  id,
  options = [],
  placeholder,
  className,
  wrapperClassName,
  children,
  ...props
}) {
  const autoId = useId();
  const selectId = id || autoId;

  return (
    <Field
      label={label}
      htmlFor={selectId}
      hint={hint}
      error={error}
      required={required}
      className={wrapperClassName}
    >
      <select
        id={selectId}
        aria-invalid={error ? 'true' : undefined}
        className={cn(controlClasses(Boolean(error)), 'pr-8', className)}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        {children}
      </select>
    </Field>
  );
}
