/** Shared display helpers for the syllabus pages. */

export const statusLabel = (status) =>
  status === 'completed' ? 'Completed' : status === 'overdue' ? 'Overdue' : 'Pending';

export const statusVariant = (status) =>
  status === 'completed' ? 'success' : status === 'overdue' ? 'danger' : 'neutral';

export const progressTone = (pct) =>
  pct >= 75 ? 'success' : pct >= 40 ? 'warning' : 'brand';

export const durationLabel = (minutes) => (minutes ? `${minutes} min` : '—');

/** Turns a stored date into the YYYY-MM-DD value an <input type="date"> needs. */
export function toDateInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
