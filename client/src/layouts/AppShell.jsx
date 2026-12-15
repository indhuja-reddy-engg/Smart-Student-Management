import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Navbar from '../components/layout/Navbar';
import { navGroupsFor } from '../config/navigation';
import { useAuth } from '../context/authStore';

/**
 * Page frame for the whole app: sidebar on the left, navbar on top,
 * page content in the middle. Every route renders inside <Outlet />.
 * The navigation is built from the signed-in role.
 */
export default function AppShell() {
  // The drawer closes from the event that opens a link, not from an effect.
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      <Sidebar
        groups={navGroupsFor(user?.role)}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar onMenuClick={() => setSidebarOpen(true)} />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>

        <footer className="mx-auto w-full max-w-[1440px] px-4 pb-6 text-xs text-muted sm:px-6 lg:px-8">
          Smart Student Management System · Department of Computer Science
        </footer>
      </div>
    </div>
  );
}

