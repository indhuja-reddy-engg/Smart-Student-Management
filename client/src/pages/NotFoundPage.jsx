import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';

export default function NotFoundPage() {
  return (
    <EmptyState
      title="Page not found"
      description="This route does not exist yet."
      action={<Button variant="outline">Back to dashboard</Button>}
    />
  );
}
