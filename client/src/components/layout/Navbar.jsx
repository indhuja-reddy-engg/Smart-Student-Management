import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MenuIcon, SearchIcon } from '../icons';
import { useAuth } from '../../context/authStore';
import NotificationBell from './NotificationBell';
import { initials } from '../../lib/format';

const roleLabel = { admin: 'Registrar', faculty: 'Faculty', student: 'Student' };

/**
 * Top bar. The search sends the term to the student list, which runs the
 * real query on the server. Students do not see a global search.
 */
export default function Navbar({ onMenuClick }) {
  const [term, setTerm] = useState('');
  const navigate = useNavigate();
  const { user } = useAuth();
  const canSearch = user?.role === 'admin' || user?.role === 'faculty';

  const submit = (event) => {
    event.preventDefault();
    const value = term.trim();
    navigate(value ? `/students?q=${encodeURIComponent(value)}` : '/students');
    setTerm('');
  };

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/85 backdrop-blur print:hidden">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="grid h-9 w-9 place-items-center rounded-md text-navy-700 hover:bg-navy-100/70 lg:hidden"
        >
          <MenuIcon size={20} />
        </button>

        <div className="hidden min-w-0 sm:block">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Department of Computer Science
          </p>
          <p className="text-sm font-medium text-navy-900">Academic year 2026–27</p>
        </div>

        {canSearch && (
          <form
            onSubmit={submit}
            role="search"
            className="relative ml-auto hidden w-64 max-w-xs sm:block"
          >
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-300">
              <SearchIcon size={16} />
            </span>
            <input
              type="search"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search students"
              aria-label="Search students"
              className="h-9 w-full rounded-lg border border-line bg-paper pl-9 pr-9 text-sm text-ink placeholder:text-navy-300 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
            <button
              type="submit"
              aria-label="Search students"
              className="absolute right-1 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-navy-300 transition-colors hover:bg-canvas hover:text-brand-700"
            >
              <SearchIcon size={15} />
            </button>
          </form>
        )}

        <div className="ml-auto flex items-center gap-1 sm:ml-0">
          <NotificationBell />

          <div className="mx-1 h-8 w-px bg-line" />

          <div className="flex shrink-0 items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-navy-800 text-[11px] font-semibold text-paper">
              {initials(user?.name) || '—'}
            </span>
            <span className="hidden leading-tight md:block">
              <span className="block max-w-[160px] truncate text-xs font-semibold text-navy-900">
                {user?.name}
              </span>
              <span className="block text-[11px] text-muted">
                {roleLabel[user?.role] || ''}
              </span>
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
