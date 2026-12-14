import { useCallback, useMemo, useRef, useState } from 'react';
import { cn } from '../lib/cn';
import { CheckIcon, CloseIcon, WarningIcon } from '../components/icons';
import { ToastContext } from './toastStore';

/**
 * Small status messages after an action. They are announced politely and
 * disappear on their own, so they never block the page.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (message, tone = 'success') => {
      nextId.current += 1;
      const id = nextId.current;
      setToasts((current) => [...current, { id, message, tone }]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({
      toast: push,
      success: (message) => push(message, 'success'),
      error: (message) => push(message, 'error'),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm shadow-float',
              toast.tone === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-brand-200 bg-paper text-navy-900'
            )}
          >
            <span
              className={cn(
                'mt-0.5 shrink-0',
                toast.tone === 'error' ? 'text-rose-700' : 'text-brand-700'
              )}
            >
              {toast.tone === 'error' ? <WarningIcon size={16} /> : <CheckIcon size={16} />}
            </span>
            <p className="flex-1 leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss message"
              className="mt-0.5 shrink-0 text-muted hover:text-ink"
            >
              <CloseIcon size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
