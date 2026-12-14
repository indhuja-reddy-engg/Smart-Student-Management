import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import ProgressBar from '../components/ui/ProgressBar';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { fetchFacultySummary } from '../api/features.api';
import { formatDate, formatPercent } from '../lib/format';
import { attendanceTone, scoreTone } from '../lib/risk';
import {
  AttendanceIcon,
  ClipboardIcon,
  StudentsIcon,
  TrendIcon,
  WarningIcon,
} from '../components/icons';

/** Faculty home: only the courses and students this teacher owns. */
export default function FacultyHomePage() {
  const load = useCallback(() => fetchFacultySummary(), []);
  const { data, loading, error, reload } = useApi(load);
  const summary = data?.data;

  const courseAverage = summary
    ? Math.round(
        (summary.courses.reduce((sum, course) => sum + course.attendancePct, 0) /
          Math.max(1, summary.courses.length)) *
          10
      ) / 10
    : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Faculty · Teaching overview"
        title={summary ? `Welcome, ${summary.faculty.name}` : 'Teaching overview'}
        description="Your courses, the students enrolled in them and the work waiting for evaluation."
      />

      {loading && (
        <Card>
          <LoadingState rows={6} />
        </Card>
      )}

      {error && (
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      )}

      {summary && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="My courses"
              value={summary.courses.length}
              hint={summary.faculty.designation}
              icon={<TrendIcon size={16} />}
              tone="navy"
            />
            <StatCard
              label="Students taught"
              value={summary.students}
              hint="across your courses"
              icon={<StudentsIcon size={16} />}
              tone="brand"
            />
            <StatCard
              label="Average attendance"
              value={formatPercent(courseAverage)}
              hint="all sessions you teach"
              icon={<AttendanceIcon size={16} />}
              tone="success"
            />
            <StatCard
              label="Waiting to evaluate"
              value={summary.pendingEvaluations}
              hint="submitted assignments"
              icon={<ClipboardIcon size={16} />}
              tone={summary.pendingEvaluations > 0 ? 'warning' : 'success'}
            />
          </div>

          <Card>
            <CardHeader
              action={
                <Link
                  to="/attendance"
                  className="text-xs font-semibold text-brand-700 hover:underline"
                >
                  Mark attendance
                </Link>
              }
            >
              <CardTitle>My courses</CardTitle>
              <CardDescription>Attendance and assessment averages from stored records</CardDescription>
            </CardHeader>

            <Table>
              <THead>
                <Tr>
                  <Th>Course</Th>
                  <Th>Credits</Th>
                  <Th align="center">Sessions</Th>
                  <Th>Attendance</Th>
                  <Th>Average score</Th>
                </Tr>
              </THead>
              <TBody>
                {summary.courses.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-muted">
                      No courses are assigned to you yet.
                    </td>
                  </tr>
                )}
                {summary.courses.map((course) => (
                  <Tr key={course.id}>
                    <Td>
                      <p className="font-medium text-navy-900">{course.title}</p>
                      <p className="text-xs text-muted">{course.code}</p>
                    </Td>
                    <Td className="text-muted tabular">{course.credits}</Td>
                    <Td align="center" className="text-muted tabular">
                      {course.sessions}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <ProgressBar
                          value={course.attendancePct}
                          tone={attendanceTone(course.attendancePct)}
                          className="w-20"
                        />
                        <span className="text-xs font-semibold text-navy-800 tabular">
                          {formatPercent(course.attendancePct)}
                        </span>
                      </div>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <ProgressBar
                          value={course.averageScore}
                          tone={scoreTone(course.averageScore)}
                          className="w-20"
                        />
                        <span className="text-xs font-semibold text-navy-800 tabular">
                          {formatPercent(course.averageScore)}
                        </span>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </Card>

          <div className="grid items-start gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader
                action={
                  <Link to="/risk" className="text-xs font-semibold text-brand-700 hover:underline">
                    Risk centre
                  </Link>
                }
              >
                <CardTitle>Students needing attention</CardTitle>
                <CardDescription>Below a threshold, or with overdue work</CardDescription>
              </CardHeader>

              <ul className="divide-y divide-line/80">
                {summary.attention.length === 0 && (
                  <li className="px-5 py-8 text-center text-sm text-muted">
                    No student in your courses is below a threshold.
                  </li>
                )}
                {summary.attention.map((student) => (
                  <li key={student.id}>
                    <Link
                      to={`/students/${student.id}`}
                      className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-canvas/50"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-navy-900">
                          {student.name}
                        </span>
                        <span className="block text-xs text-muted">
                          {student.rollNumber} · {formatPercent(student.attendancePct)} attendance
                        </span>
                      </span>
                      <Badge
                        variant={student.band === 'high' ? 'danger' : 'warning'}
                        size="sm"
                        dot
                      >
                        {student.band === 'high' ? 'High risk' : 'Medium risk'}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <CardHeader
                action={
                  <Link
                    to="/assignments"
                    className="text-xs font-semibold text-brand-700 hover:underline"
                  >
                    Assignments
                  </Link>
                }
              >
                <CardTitle>Next deadlines</CardTitle>
                <CardDescription>Work you set for your courses</CardDescription>
              </CardHeader>

              <ul className="divide-y divide-line/80">
                {summary.upcomingDeadlines.length === 0 && (
                  <li className="px-5 py-8 text-center text-sm text-muted">
                    No open deadlines. Create an assignment to give students a target.
                  </li>
                )}
                {summary.upcomingDeadlines.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-navy-900">
                        {item.title}
                      </span>
                      <span className="block text-xs text-muted">{item.course}</span>
                    </span>
                    <span className="text-xs font-semibold text-navy-800">
                      {formatDate(item.dueDate)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <p className="flex items-center gap-1.5 text-xs text-muted">
            <WarningIcon size={14} />
            You can only open and edit your own courses. The API enforces the same rule.
          </p>
        </>
      )}
    </div>
  );
}
