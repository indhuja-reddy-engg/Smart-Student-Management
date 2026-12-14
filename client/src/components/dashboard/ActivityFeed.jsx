import { timeAgo } from '../../lib/format';

const dotClass = {
  enrollment: 'bg-brand-500',
  attendance: 'bg-amber-500',
  results: 'bg-navy-600',
  course: 'bg-emerald-600',
  system: 'bg-navy-300',
};

/** The administrative trail, newest first. */
export default function ActivityFeed({ items = [] }) {
  if (items.length === 0) {
    return (
      <p className="px-5 py-8 text-center text-sm text-muted">
        No administrative activity yet.
      </p>
    );
  }

  return (
    <ul className="px-5 py-4">
      {items.map((item, index) => (
        <li key={item.id || `${item.action}-${index}`} className="relative flex gap-3 pb-4 last:pb-0">
          {index < items.length - 1 && (
            <span className="absolute left-[3.5px] top-3.5 bottom-0 w-px bg-line" />
          )}
          <span
            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
              dotClass[item.type] || dotClass.system
            }`}
          />
          <div className="min-w-0">
            <p className="text-sm leading-snug text-navy-800">{item.action}</p>
            <p className="mt-0.5 text-xs text-muted">
              {item.actor}
              {item.target ? ` · ${item.target}` : ''} · {timeAgo(item.createdAt)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
