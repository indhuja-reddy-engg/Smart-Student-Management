import Badge from '../ui/Badge';
import { formatShortDate, dayName } from '../../lib/format';

const kindVariant = {
  exam: 'danger',
  assignment: 'warning',
  seminar: 'brand',
  holiday: 'neutral',
  review: 'navy',
};

/** The next academic dates from the academic calendar. */
export default function UpcomingEvents({ events = [] }) {
  if (events.length === 0) {
    return (
      <p className="px-5 py-8 text-center text-sm text-muted">
        No academic events are scheduled.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-line/80">
      {events.map((event) => (
        <li key={event.id || `${event.title}-${event.date}`} className="flex gap-3 px-5 py-3">
          <div className="w-12 shrink-0 rounded-md border border-line bg-canvas/60 py-1.5 text-center">
            <p className="font-display text-lg font-semibold leading-none text-navy-900 tabular">
              {new Date(event.date).getDate()}
            </p>
            <p className="mt-0.5 text-[10px] uppercase tracking-wide text-muted">
              {dayName(event.date)}
            </p>
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-navy-900">{event.title}</p>
            <p className="mt-0.5 text-xs text-muted">
              {formatShortDate(event.date)}
              {event.venue ? ` · ${event.venue}` : ''}
              {event.course?.code ? ` · ${event.course.code}` : ''}
            </p>
          </div>

          <Badge variant={kindVariant[event.kind] || 'neutral'} size="sm">
            {event.kind}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
