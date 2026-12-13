import { cn } from '../../lib/cn';

/**
 * Compose a card from its parts:
 * <Card><CardHeader><CardTitle/></CardHeader><CardContent/></Card>
 */
export function Card({ className, children, ...props }) {
  return (
    <section
      className={cn('rounded-xl border border-line bg-white shadow-card', className)}
      {...props}
    >
      {children}
    </section>
  );
}

export function CardHeader({ className, children, action, ...props }) {
  return (
    <header
      className={cn(
        'flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4',
        className
      )}
      {...props}
    >
      <div className="min-w-0">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

export function CardTitle({ className, children, ...props }) {
  return (
    <h2 className={cn('text-base font-semibold text-ink', className)} {...props}>
      {children}
    </h2>
  );
}

export function CardDescription({ className, children, ...props }) {
  return (
    <p className={cn('mt-1 text-sm text-muted', className)} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ className, children, ...props }) {
  return (
    <div className={cn('px-5 py-5', className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }) {
  return (
    <footer
      className={cn(
        'flex flex-wrap items-center justify-end gap-3 border-t border-line bg-slate-50/60 px-5 py-3',
        className
      )}
      {...props}
    >
      {children}
    </footer>
  );
}

export default Card;
