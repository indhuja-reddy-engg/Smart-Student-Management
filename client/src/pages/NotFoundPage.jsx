import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import { ChevronLeftIcon } from '../components/icons';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="font-display text-6xl font-semibold text-navy-300 tabular">404</p>
      <h1 className="mt-4 font-display text-2xl font-semibold text-navy-900">
        This page is not in the register
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        The address you opened does not match any page in the academic office system.
      </p>
      <Link to="/" className="mt-6">
        <Button leftIcon={<ChevronLeftIcon size={16} />}>Back to dashboard</Button>
      </Link>
    </div>
  );
}
