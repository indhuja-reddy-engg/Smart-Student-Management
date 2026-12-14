import { cn } from '../../lib/cn';

/**
 * Compose a card from its parts:
 * <Card><CardHeader><CardTitle/></CardHeader><CardContent/></Card>
 */
export function Card({ className, children, ...props }) {
  return (
    <section
      className={cn('min-w-0 rounded-card border border-line bg-paper shadow-card', className)}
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
    <h2
      className={cn('font-display text-lg font-semibold leading-tight text-navy-900', className)}
      {...props}
    >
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
        'flex flex-wrap items-center justify-between gap-3 border-t border-line bg-canvas/50 px-5 py-3',
        className
      )}
      {...props}
    >
      {children}
    </footer>
  );
}

export default Card;
