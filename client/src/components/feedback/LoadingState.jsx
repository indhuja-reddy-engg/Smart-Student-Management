import { cn } from '../../lib/cn';

/** Quiet placeholder blocks while data loads. */
export default function LoadingState({ rows = 4, className }) {
  return (
    <div className={cn('space-y-3 p-5', className)} aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="h-11 animate-pulse rounded-md bg-sand/70"
          style={{ animationDelay: `${index * 70}ms` }}
        />
      ))}
    </div>
  );
}
