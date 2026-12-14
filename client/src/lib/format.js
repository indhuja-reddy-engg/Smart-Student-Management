/** Shared formatters, so dates and numbers read the same on every page. */

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const shortDateFormat = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
});

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
});

export const formatDate = (value) =>
  value ? dateFormat.format(new Date(value)) : '—';

export const formatShortDate = (value) =>
  value ? shortDateFormat.format(new Date(value)) : '—';

export const formatTime = (value) =>
  value ? timeFormat.format(new Date(value)) : '';

export const formatPercent = (value) =>
  `${Number(value || 0).toFixed(1).replace(/\.0$/, '')}%`;

export const formatNumber = (value) =>
  new Intl.NumberFormat('en-IN').format(Number(value) || 0);

/** "2 hours ago" for the activity feed. */
export function timeAgo(value) {
  if (!value) return '';
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);

  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  return formatDate(value);
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export const dayName = (value) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(new Date(value));
