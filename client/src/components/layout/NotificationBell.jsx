import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useApi from '../../hooks/useApi';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../api/features.api';
import { BellIcon } from '../icons';
import { cn } from '../../lib/cn';
import { timeAgo } from '../../lib/format';

const tones = {
  risk: 'bg-rose-600',
  attendance: 'bg-amber-600',
  assignment: 'bg-brand-600',
  deadline: 'bg-brand-600',
  marks: 'bg-navy-600',
  announcement: 'bg-navy-400',
};

/**
 * Bell with the real unread count. The list is fetched once, then refreshed
 * when it is opened, and every change is written to the database.
 */
export default function NotificationBell() {
  const load = useCallback(() => fetchNotifications(), []);
  const { data, reload, loading } = useApi(load);
  const [open, setOpen] = useState(false);
  const panelRef = useRef(null);
  const navigate = useNavigate();

  const items = data?.data || [];
  const unread = data?.unread || 0;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) reload();
  };

  const openItem = async (item) => {
    setOpen(false);
    if (!item.read) {
      try {
        await markNotificationRead(item.id);
      } catch {
        // The feed reloads on the next open either way.
      }
    }
    if (item.link) navigate(item.link);
    else reload();
  };

  const readAll = async () => {
    try {
      await markAllNotificationsRead();
      reload();
    } catch {
      // Keep the previous list; the next open retries.
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={toggle}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
        className="relative grid h-9 w-9 place-items-center rounded-md text-navy-700 transition-colors hover:bg-navy-100/70"
      >
        <BellIcon size={19} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-[17px] place-items-center rounded-full bg-rose-700 px-1 text-[10px] font-semibold leading-[17px] text-paper">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute right-0 z-40 mt-2 w-[320px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-line bg-paper shadow-float">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-sm font-semibold text-navy-900">Notifications</p>
              <button
                type="button"
                onClick={readAll}
                disabled={unread === 0}
                className="text-xs font-medium text-brand-700 hover:underline disabled:text-muted disabled:no-underline"
              >
                Mark all read
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto">
              {loading && <p className="px-4 py-6 text-sm text-muted">Loading…</p>}

              {!loading && items.length === 0 && (
                <p className="px-4 py-8 text-center text-sm text-muted">
                  No notifications yet.
                </p>
              )}

              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openItem(item)}
                  className={cn(
                    'flex w-full items-start gap-3 border-b border-line/70 px-4 py-3 text-left transition-colors last:border-0 hover:bg-canvas/60',
                    !item.read && 'bg-brand-50/40'
                  )}
                >
                  <span
                    className={cn(
                      'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                      tones[item.type] || 'bg-navy-400'
                    )}
                  />
                  <span className="min-w-0">
                    <span
                      className={cn(
                        'block text-sm leading-snug',
                        item.read ? 'text-navy-800' : 'font-medium text-navy-900'
                      )}
                    >
                      {item.title}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted">
                      {item.message}
                    </span>
                    <span className="mt-1 block text-[11px] text-navy-300">
                      {timeAgo(item.createdAt)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
