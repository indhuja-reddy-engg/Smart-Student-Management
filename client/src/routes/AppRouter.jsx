import { Route, Routes } from 'react-router-dom';
import AppShell from '../layouts/AppShell';
import DashboardPage from '../pages/DashboardPage';
import DesignSystemPage from '../pages/DesignSystemPage';
import NotFoundPage from '../pages/NotFoundPage';

/**
 * All routes in one place. Feature pages are added here as they are built.
 */
export default function AppRouter() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="design-system" element={<DesignSystemPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
