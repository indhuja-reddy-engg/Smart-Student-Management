import { BellIcon, ChevronDownIcon, MenuIcon, SearchIcon } from '../icons';

/**
 * Top bar of the dashboard. Sticky, so it stays visible on long pages.
 */
export default function Navbar({ title = 'Dashboard', onMenuClick }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white/85 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <MenuIcon size={20} />
        </button>

        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold text-ink sm:text-base">
            {title}
          </h1>
          <p className="hidden text-xs text-muted sm:block">
            Smart Student Management System
          </p>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {/* Search: hidden on the smallest screens */}
          <div className="relative hidden md:block">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <SearchIcon size={16} />
            </span>
            <input
              type="search"
              placeholder="Search students, courses..."
              aria-label="Search"
              className="h-9 w-56 rounded-lg border border-line bg-slate-50 pl-9 pr-3 text-sm text-ink placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 lg:w-64"
            />
          </div>

          <button
            type="button"
            aria-label="Notifications"
            className="relative grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <BellIcon size={19} />
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
          </button>

          <div className="mx-1 hidden h-8 w-px bg-line sm:block" />

          <button
            type="button"
            className="flex items-center gap-2.5 rounded-lg p-1 pr-2 hover:bg-slate-100"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
              AD
            </span>
            <span className="hidden text-left sm:block">
              <span className="block text-xs font-semibold text-ink">Admin User</span>
              <span className="block text-[11px] text-muted">Administrator</span>
            </span>
            <ChevronDownIcon size={16} className="hidden text-slate-400 sm:block" />
          </button>
        </div>
      </div>
    </header>
  );
}
