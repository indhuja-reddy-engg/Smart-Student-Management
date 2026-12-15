import { NavLink } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { useAuth } from '../../context/authStore';
import { CloseIcon, LogoutIcon } from '../icons';

const roleLabel = { admin: 'Registrar', faculty: 'Faculty', student: 'Student' };

/**
 * Sidebar navigation.
 * Large screens: always visible next to the page.
 * Small screens: a drawer that slides over the page.
 */
export default function Sidebar({ groups = [], open, onClose }) {
  const { user, logout } = useAuth();

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden="true"
        className={cn(
          'fixed inset-0 z-30 bg-navy-950/60 backdrop-blur-[2px] transition-opacity lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
      />

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[264px] shrink-0 flex-col bg-navy-950 print:hidden',
          'transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
        aria-label="Main navigation"
      >
        <div className="flex h-16 items-center justify-between border-b border-navy-800 px-5">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-md bg-brand-600 font-display text-sm font-semibold text-paper">
              SS
            </span>
            <span className="leading-tight">
              <span className="block font-display text-[15px] font-semibold text-paper">
                Smart Student
              </span>
              <span className="eyebrow block text-[10px] text-navy-300">
                Academic office
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="grid h-8 w-8 place-items-center rounded-lg text-navy-200 hover:bg-navy-800 lg:hidden"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3">
          {groups.map((group) => (
            <div key={group.label || 'primary'} className="mt-4 first:mt-0">
              {group.label && (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-navy-300/80">
                  {group.label}
                </p>
              )}

              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.label}
                    to={item.to}
                    end={item.end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      cn(
                        'relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors',
                        isActive
                          ? 'bg-navy-800 font-medium text-paper'
                          : 'text-navy-200 hover:bg-navy-800/60 hover:text-paper'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={cn(
                            'absolute left-0 top-2 bottom-2 w-[2px] rounded-full transition-colors',
                            isActive ? 'bg-brand-400' : 'bg-transparent'
                          )}
                        />
                        {item.icon && <item.icon size={18} className="shrink-0" />}
                        {item.label}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-navy-800 p-3">
          <div className="rounded-md border border-navy-800 bg-navy-900/80 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-navy-300">
              {roleLabel[user?.role] || 'Signed in'}
            </p>
            <p className="mt-1 truncate text-sm font-medium text-paper">{user?.name}</p>
            <p className="truncate text-xs text-navy-300">
              {user?.student?.rollNumber || user?.email}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="mt-1 flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-navy-200 transition-colors hover:bg-navy-800/60 hover:text-paper"
          >
            <LogoutIcon size={18} />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
