import { createContext, useContext } from 'react';

/** The context object and its hook live apart from the provider component. */
export const ToastContext = createContext(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
