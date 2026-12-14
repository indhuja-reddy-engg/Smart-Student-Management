import { useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/ui/StatCard';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import AttendanceTrendChart from '../components/charts/AttendanceTrendChart';
import ScoreBandChart from '../components/charts/ScoreBandChart';
import RiskList from '../components/dashboard/RiskList';
import UpcomingEvents from '../components/dashboard/UpcomingEvents';
import ActivityFeed from '../components/dashboard/ActivityFeed';
import useApi from '../hooks/useApi';
import { fetchDashboard } from '../api/academics.api';
import { formatDate, formatNumber, formatPercent } from '../lib/format';
import {
  AttendanceIcon,
  BookIcon,
  PlusIcon,
  RefreshIcon,
  ReportsIcon,
  StudentsIcon,
  TrendIcon,
  UserIcon,
  WarningIcon,
} from '../components/icons';

function CardLink({ to, children }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800 hover:underline"
    >
      {children}
    </Link>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const load = useCallback(() => fetchDashboard(), []);
  const { data, loading, error, reload } = useApi(load);

  const dashboard = data?.data;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Semester 5 · Computer Science · 2026–27"
        title="Academic overview"
        description="Attendance, assessment results and student risk for the current semester, read live from the department records."
        actions={
          <>
            <Button
              variant="outline"
              onClick={reload}
              leftIcon={<RefreshIcon size={15} />}
              loading={loading}
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate('/reports')}
              leftIcon={<ReportsIcon size={15} />}
            >
              Reports
            </Button>
            <Button
              onClick={() => navigate('/students?new=1')}
              leftIcon={<PlusIcon size={16} />}
            >
              Add student
            </Button>
          </>
        }
      />

      {error && (
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      )}

      {loading && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-[132px] animate-pulse rounded-card border border-line bg-paper" />
            ))}
          </div>
          <Card>
            <LoadingState rows={7} />
          </Card>
        </>
      )}

      {dashboard && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              {
                to: '/students',
                label: 'Students enrolled',
                value: formatNumber(dashboard.totals.students),
                hint: 'active in Semester 5',
                icon: <StudentsIcon size={16} />,
                tone: 'navy',
              },
              {
                to: '/faculty',
                label: 'Faculty',
                value: formatNumber(dashboard.totals.faculty),
                hint: 'teaching this term',
                icon: <UserIcon size={16} />,
                tone: 'navy',
              },
              {
                to: '/courses',
                label: 'Courses',
                value: formatNumber(dashboard.totals.courses),
                hint: 'in the semester catalogue',
                icon: <BookIcon size={16} />,
                tone: 'brand',
              },
              {
                to: '/attendance',
                label: 'Attendance',
                value: formatPercent(dashboard.overallAttendance),
                hint: 'all sessions this term',
                footnote: dashboard.latestSession
                  ? `Latest session ${formatDate(dashboard.latestSession.date)}`
                  : undefined,
                change: dashboard.latestSession?.change,
                changeTone: dashboard.latestSession?.change < 0 ? 'down' : 'up',
                icon: <AttendanceIcon size={16} />,
                tone: 'brand',
              },
              {
                to: '/performance',
                label: 'Average score',
                value: formatPercent(dashboard.averageScore),
                hint: 'all assessments this term',
                icon: <TrendIcon size={16} />,
                tone: 'success',
              },
              {
                to: '/risk',
                label: 'Students at risk',
                value: formatNumber(dashboard.totals.atRisk),
                hint: `${dashboard.totals.critical} high-risk cases`,
                footnote: `${dashboard.totals.pendingSubmissions} submissions await evaluation`,
                icon: <WarningIcon size={16} />,
                tone: 'warning',
              },
            ].map((card) => (
              <Link
                key={card.label}
                to={card.to}
                aria-label={`${card.label}: ${card.value}`}
                className="block rounded-card transition-transform hover:-translate-y-0.5"
              >
                <StatCard
                  label={card.label}
                  value={card.value}
                  hint={card.hint}
                  footnote={card.footnote}
                  change={card.change}
                  changeTone={card.changeTone}
                  icon={card.icon}
                  tone={card.tone}
                  className="h-full"
                />
              </Link>
            ))}
          </div>

          <div className="grid items-start gap-4 xl:grid-cols-3">
            <Card className="flex flex-col xl:col-span-2">
              <CardHeader
                action={
                  <Badge variant="navy" size="sm">
                    Weekly
                  </Badge>
                }
              >
                <CardTitle>Attendance trend</CardTitle>
                <CardDescription>
                  Share of attended classes over the last nine weeks
                </CardDescription>
              </CardHeader>
              <div className="h-64 min-w-0 overflow-hidden px-3 py-4 sm:px-5">
                <AttendanceTrendChart data={dashboard.attendanceTrend} />
              </div>
              {dashboard.attendanceTrend.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-xs text-muted">
                  <span>
                    Best week{' '}
                    <span className="font-semibold text-navy-800">
                      {formatPercent(
                        Math.max(...dashboard.attendanceTrend.map((week) => week.pct))
                      )}
                    </span>
                  </span>
                  <span>
                    Lowest week{' '}
                    <span className="font-semibold text-navy-800">
                      {formatPercent(
                        Math.min(...dashboard.attendanceTrend.map((week) => week.pct))
                      )}
                    </span>
                  </span>
                  <span>Target 75%</span>
                </div>
              )}
            </Card>

            <Card>
              <CardHeader action={<CardLink to="/students?risk=at-risk">View all</CardLink>}>
                <CardTitle>Academic risk</CardTitle>
                <CardDescription>Students who need a check-in</CardDescription>
              </CardHeader>
              <RiskList students={dashboard.riskStudents} />
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle>Score distribution</CardTitle>
                <CardDescription>Students by average score band</CardDescription>
              </CardHeader>
              <div className="h-60 min-w-0 overflow-hidden px-3 py-4 sm:px-5">
                <ScoreBandChart data={dashboard.performanceBands} />
              </div>
            </Card>

            <Card>
              <CardHeader action={<CardLink to="/courses">Courses</CardLink>}>
                <CardTitle>Upcoming academic work</CardTitle>
                <CardDescription>From the academic calendar</CardDescription>
              </CardHeader>
              <UpcomingEvents events={dashboard.upcomingEvents} />
            </Card>

            <Card>
              <CardHeader action={<CardLink to="/activity">Activity log</CardLink>}>
                <CardTitle>Administrative activity</CardTitle>
                <CardDescription>Latest changes to student records</CardDescription>
              </CardHeader>
              <ActivityFeed items={dashboard.recentActivity} />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
