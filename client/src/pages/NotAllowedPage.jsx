import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import { ChevronLeftIcon } from '../components/icons';

/** Shown when a signed-in person opens a page their role does not allow. */
export default function NotAllowedPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="font-display text-6xl font-semibold text-navy-300 tabular">403</p>
      <h1 className="mt-4 font-display text-2xl font-semibold text-navy-900">
        This page is not part of your role
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        Your account does not have access to this section. Ask the academic office if you
        think this is wrong.
      </p>
      <Link to="/" className="mt-6">
        <Button leftIcon={<ChevronLeftIcon size={16} />}>Back to my dashboard</Button>
      </Link>
    </div>
  );
}
