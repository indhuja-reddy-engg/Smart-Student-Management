import { cn } from '../../lib/cn';

/**
 * Shared look for every text control, so inputs never differ between pages.
 * Kept in its own file so Field.jsx exports only a component.
 */
export const controlClasses = (hasError) =>
  cn(
    'w-full rounded-lg border bg-white px-3 py-2 text-sm text-ink shadow-sm transition-colors',
    'placeholder:text-slate-400',
    'focus:outline-none focus:ring-2',
    'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500',
    hasError
      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
      : 'border-line focus:border-brand-500 focus:ring-brand-500/20'
  );
