import Button from '../ui/Button';
import { AlertIcon, RefreshIcon } from '../icons';

/** Shown when a request fails. Always offers a way to try again. */
export default function ErrorState({ title = 'Could not load this data', message, onRetry }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-700/15">
        <AlertIcon size={20} />
      </span>
      <p className="mt-3 text-sm font-semibold text-navy-900">{title}</p>
      {message && <p className="mt-1 max-w-sm text-sm text-muted">{message}</p>}
      <p className="mt-1 max-w-sm text-xs text-muted">
        Check that the API is running on port 5000.
      </p>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={onRetry}
          leftIcon={<RefreshIcon size={15} />}
        >
          Try again
        </Button>
      )}
    </div>
  );
}
