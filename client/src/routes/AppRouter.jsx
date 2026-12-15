import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from '../layouts/AppShell';
import { useAuth } from '../context/authStore';
import LoginPage from '../pages/LoginPage';
import DashboardPage from '../pages/DashboardPage';
import StudentsPage from '../pages/StudentsPage';
import StudentDetailPage from '../pages/StudentDetailPage';
import CoursesPage from '../pages/CoursesPage';
import AttendancePage from '../pages/AttendancePage';
import PerformancePage from '../pages/PerformancePage';
import ActivityPage from '../pages/ActivityPage';
import StatusPage from '../pages/StatusPage';
import NotFoundPage from '../pages/NotFoundPage';
import NotAllowedPage from '../pages/NotAllowedPage';
import RiskCentrePage from '../pages/RiskCentrePage';
import FacultyPage from '../pages/FacultyPage';
import AssignmentsPage from '../pages/AssignmentsPage';
import ReportsPage from '../pages/ReportsPage';
import FacultyHomePage from '../pages/FacultyHomePage';
import StudentPortalPage from '../pages/StudentPortalPage';
import MyAssignmentsPage from '../pages/MyAssignmentsPage';
import MyAttendancePage from '../pages/MyAttendancePage';
import MyTimetablePage from '../pages/MyTimetablePage';
import FacultyTimetablePage from '../pages/FacultyTimetablePage';
import AcademicHistoryPage from '../pages/AcademicHistoryPage';
import LeaveApplicationPage from '../pages/LeaveApplicationPage';
import AssistantPage from '../pages/AssistantPage';
import PlannerPage from '../pages/PlannerPage';
import FacultyMenteesPage from '../pages/FacultyMenteesPage';
import MeetingRequestsPage from '../pages/MeetingRequestsPage';
import MyMentorPage from '../pages/MyMentorPage';
import SyllabusManagementPage from '../pages/SyllabusManagementPage';
import TeachingProgressPage from '../pages/TeachingProgressPage';
import MySyllabusPage from '../pages/MySyllabusPage';
import TodaysTeachingPlanPage from '../pages/TodaysTeachingPlanPage';

/** Blocks the app until a session exists. */
function RequireAuth({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas">
        <div className="text-center">
          <span className="mx-auto block h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
          <p className="mt-3 text-sm text-muted">Restoring your session…</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  return children;
}

/** Blocks a page by role. The API checks again on every request. */
function RequireRole({ roles, children }) {
  const { user } = useAuth();
  if (!roles.includes(user?.role)) return <NotAllowedPage />;
  return children;
}

/** The first page differs per role. */
function Home() {
  const { user } = useAuth();
  if (user?.role === 'student') return <Navigate to="/portal" replace />;
  if (user?.role === 'faculty') return <FacultyHomePage />;
  return <DashboardPage />;
}

const staff = ['admin', 'faculty'];

export default function AppRouter() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<Home />} />

        {/* Shared teaching routes */}
        <Route
          path="students"
          element={
            <RequireRole roles={staff}>
              <StudentsPage />
            </RequireRole>
          }
        />
        <Route
          path="students/:id"
          element={
            <RequireRole roles={staff}>
              <StudentDetailPage />
            </RequireRole>
          }
        />
        <Route path="courses" element={<CoursesPage />} />
        <Route
          path="attendance"
          element={
            <RequireRole roles={staff}>
              <AttendancePage />
            </RequireRole>
          }
        />
        <Route
          path="performance"
          element={
            <RequireRole roles={['admin']}>
              <PerformancePage />
            </RequireRole>
          }
        />
        <Route
          path="risk"
          element={
            <RequireRole roles={staff}>
              <RiskCentrePage />
            </RequireRole>
          }
        />
        <Route
          path="faculty"
          element={
            <RequireRole roles={['admin']}>
              <FacultyPage />
            </RequireRole>
          }
        />
        <Route
          path="assignments"
          element={
            <RequireRole roles={staff}>
              <AssignmentsPage />
            </RequireRole>
          }
        />
        {/* Syllabus and teaching progress: admin manages, faculty teaches */}
        <Route
          path="syllabus"
          element={
            <RequireRole roles={['admin']}>
              <SyllabusManagementPage />
            </RequireRole>
          }
        />
        <Route
          path="teaching-progress"
          element={
            <RequireRole roles={['admin']}>
              <TeachingProgressPage />
            </RequireRole>
          }
        />
        <Route
          path="my-syllabus"
          element={
            <RequireRole roles={['faculty']}>
              <MySyllabusPage />
            </RequireRole>
          }
        />
        <Route
          path="teaching-plan"
          element={
            <RequireRole roles={['faculty']}>
              <TodaysTeachingPlanPage />
            </RequireRole>
          }
        />
        <Route
          path="reports"
          element={
            <RequireRole roles={staff}>
              <ReportsPage />
            </RequireRole>
          }
        />
        <Route
          path="activity"
          element={
            <RequireRole roles={['admin']}>
              <ActivityPage />
            </RequireRole>
          }
        />
        <Route
          path="status"
          element={
            <RequireRole roles={['admin']}>
              <StatusPage />
            </RequireRole>
          }
        />

        {/* Faculty routes */}
        <Route
          path="faculty/timetable"
          element={
            <RequireRole roles={['faculty']}>
              <FacultyTimetablePage />
            </RequireRole>
          }
        />

        {/* Student routes */}
        <Route
          path="portal"
          element={
            <RequireRole roles={['student']}>
              <StudentPortalPage />
            </RequireRole>
          }
        />
        <Route
          path="portal/timetable"
          element={
            <RequireRole roles={['student']}>
              <MyTimetablePage />
            </RequireRole>
          }
        />
        <Route
          path="portal/academic-history"
          element={
            <RequireRole roles={['student']}>
              <AcademicHistoryPage />
            </RequireRole>
          }
        />
        <Route
          path="portal/leave"
          element={
            <RequireRole roles={['student']}>
              <LeaveApplicationPage />
            </RequireRole>
          }
        />
        <Route
          path="portal/assignments"
          element={
            <RequireRole roles={['student']}>
              <MyAssignmentsPage />
            </RequireRole>
          }
        />
        <Route
          path="portal/attendance"
          element={
            <RequireRole roles={['student']}>
              <MyAttendancePage />
            </RequireRole>
          }
        />
        <Route
          path="portal/assistant"
          element={
            <RequireRole roles={['student']}>
              <AssistantPage />
            </RequireRole>
          }
        />
        <Route
          path="portal/planner"
          element={
            <RequireRole roles={['student']}>
              <PlannerPage />
            </RequireRole>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route
  path="faculty/mentees"
  element={
    <RequireRole roles={['faculty']}>
      <FacultyMenteesPage />
    </RequireRole>
  }
/>

<Route
  path="mentorship/requests"
  element={
    <RequireRole roles={['faculty', 'admin']}>
      <MeetingRequestsPage />
    </RequireRole>
  }
/>

<Route
  path="portal/mentor"
  element={
    <RequireRole roles={['student']}>
      <MyMentorPage />
    </RequireRole>
  }
/>
    </Routes>
  );
}
