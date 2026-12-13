import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Navbar from '../components/layout/Navbar';
import { navItems } from '../config/navigation';

const titles = {
  '/': 'Dashboard',
  '/design-system': 'Design system',
};

/**
 * Page frame for the whole app: sidebar on the left, navbar on top,
 * page content in the middle. Every route renders inside <Outlet />.
 */
export default function AppShell() {
  // The drawer closes from the event that opens a link, not from an effect.
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar items={navItems} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar title={titles[pathname] || 'Smart Student'} onMenuClick={() => setSidebarOpen(true)} />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
