import Button from './ui/Button';
import { ChevronLeftIcon, ChevronRightIcon } from './icons';
import { cn } from '../lib/cn';

/** Page controls for any list. Shows the range, not only the page number. */
export default function Pagination({ page, pages, total, limit, onChange, className }) {
  if (!total) return null;

  const first = (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3',
        className
      )}
    >
      <p className="text-xs text-muted">
        Showing <span className="font-semibold text-navy-800">{first}–{last}</span> of{' '}
        <span className="font-semibold text-navy-800">{total}</span>
      </p>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          leftIcon={<ChevronLeftIcon size={15} />}
        >
          Previous
        </Button>
        <span className="px-1 text-xs text-muted">
          Page {page} of {pages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
          rightIcon={<ChevronRightIcon size={15} />}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
