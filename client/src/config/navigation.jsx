import {
  AttendanceIcon,
  DashboardIcon,
  ReportsIcon,
  SettingsIcon,
  StudentsIcon,
} from '../components/icons';

/**
 * Sidebar links in one place. Add a page by adding an entry here.
 * Only the pages that exist in AppRouter should be here.
 */
export const navItems = [
  { label: 'Dashboard', to: '/', icon: DashboardIcon, end: true },
  { label: 'Students', to: '/design-system', icon: StudentsIcon },
  { label: 'Attendance', to: '/design-system', icon: AttendanceIcon },
  { label: 'Reports', to: '/design-system', icon: ReportsIcon },
  { label: 'Settings', to: '/design-system', icon: SettingsIcon },
];
