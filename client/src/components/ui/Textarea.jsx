import { useId } from 'react';
import Field from './Field';
import { controlClasses } from './controlClasses';
import { cn } from '../../lib/cn';

export default function Textarea({
  label,
  hint,
  error,
  required,
  id,
  rows = 4,
  className,
  wrapperClassName,
  ...props
}) {
  const autoId = useId();
  const textareaId = id || autoId;

  return (
    <Field
      label={label}
      htmlFor={textareaId}
      hint={hint}
      error={error}
      required={required}
      className={wrapperClassName}
    >
      <textarea
        id={textareaId}
        rows={rows}
        aria-invalid={error ? 'true' : undefined}
        className={cn(controlClasses(Boolean(error)), 'resize-y', className)}
        {...props}
      />
    </Field>
  );
}
