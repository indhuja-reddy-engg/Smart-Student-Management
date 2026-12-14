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
import { fetchStudentSummary } from '../api/features.api';
import { formatDate, formatPercent } from '../lib/format';
import { attendanceTone, scoreTone } from '../lib/risk';
import {
  AttendanceIcon,
  ClipboardIcon,
  SparkIcon,
  TrendIcon,
  CalendarIcon,
} from '../components/icons';

const bandBadge = (band) =>
  band === 'high' ? 'danger' : band === 'medium' ? 'warning' : 'success';

const bandWord = (band) =>
  band === 'high' ? 'High risk' : band === 'medium' ? 'Needs attention' : 'On track';

/** The student's own record: marks, attendance, work and risk reasons. */
export default function StudentPortalPage() {
  const load = useCallback(() => fetchStudentSummary(), []);
  const { data, loading, error, reload } = useApi(load);
  const summary = data?.data;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          summary
            ? `Semester ${summary.student.semester} · Section ${summary.student.section} · ${summary.student.department}`
            : 'Student portal'
        }
        title={summary ? summary.student.name : 'My portal'}
        description={
          summary
            ? `${summary.student.rollNumber} · ${summary.student.email}`
            : 'Your own academic records from the department database.'
        }
        actions={
          summary?.risk ? (
            <Badge variant={bandBadge(summary.risk.band)} dot>
              {bandWord(summary.risk.band)}
            </Badge>
          ) : null
        }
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
              label="My attendance"
              value={formatPercent(summary.attendancePct)}
              hint={`${summary.present} of ${summary.sessions} classes`}
              footnote={`Requirement ${summary.thresholds.attendance}%`}
              icon={<AttendanceIcon size={16} />}
              tone={summary.attendancePct < summary.thresholds.attendance ? 'danger' : 'brand'}
            />
            <StatCard
              label="Average score"
              value={formatPercent(summary.averageScore)}
              hint="all recorded assessments"
              icon={<TrendIcon size={16} />}
              tone={summary.averageScore < 50 ? 'danger' : 'success'}
            />
            <StatCard
              label="Pending work"
              value={summary.pendingCount}
              hint={`${summary.overdueCount} overdue`}
              icon={<ClipboardIcon size={16} />}
              tone={summary.pendingCount > 0 ? 'warning' : 'success'}
            />
            <StatCard
              label="Graded work"
              value={summary.gradedCount}
              hint="with faculty feedback"
              icon={<SparkIcon size={16} />}
              tone="navy"
            />
          </div>

          <div className="grid items-start gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader
                action={
                  <Link
                    to="/portal/attendance"
                    className="text-xs font-semibold text-brand-700 hover:underline"
                  >
                    Attendance detail
                  </Link>
                }
              >
                <CardTitle>Course performance</CardTitle>
                <CardDescription>Attendance and marks for each enrolled course</CardDescription>
              </CardHeader>

              <Table>
                <THead>
                  <Tr>
                    <Th>Course</Th>
                    <Th align="center">Credits</Th>
                    <Th>Attendance</Th>
                    <Th>Score</Th>
                  </Tr>
                </THead>
                <TBody>
                  {summary.courses.map((course) => (
                    <Tr key={course.id}>
                      <Td>
                        <p className="font-medium text-navy-900">{course.title}</p>
                        <p className="text-xs text-muted">
                          {course.code} · {course.faculty}
                        </p>
                      </Td>
                      <Td align="center" className="tabular text-muted">
                        {course.credits}
                      </Td>
                      <Td>
                        <div className="flex items-center gap-2">
                          <ProgressBar
                            value={course.attendancePct}
                            tone={attendanceTone(course.attendancePct)}
                            className="w-16"
                          />
                          <span className="text-xs font-semibold text-navy-800 tabular">
                            {formatPercent(course.attendancePct)}
                          </span>
                        </div>
                      </Td>
                      <Td>
                        <div className="flex items-center gap-2">
                          <ProgressBar
                            value={course.score}
                            tone={scoreTone(course.score)}
                            className="w-16"
                          />
                          <span className="text-xs font-semibold text-navy-800 tabular">
                            {formatPercent(course.score)}
                          </span>
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>What to work on</CardTitle>
                <CardDescription>From the risk rules, with your numbers</CardDescription>
              </CardHeader>

              <div className="space-y-3 px-5 py-4">
                {summary.risk?.reasons?.length > 0 ? (
                  summary.risk.reasons.map((reason) => (
                    <div
                      key={reason.code}
                      className="rounded-md border border-line bg-canvas/50 px-3 py-2"
                    >
                      <p className="text-sm font-semibold text-navy-900">{reason.label}</p>
                      <p className="mt-0.5 text-xs text-muted">{reason.detail}</p>
                    </div>
                  ))
                ) : (
                  <p className="rounded-md border border-brand-200 bg-brand-50/60 px-3 py-2 text-sm text-brand-900">
                    Both attendance and marks are above their thresholds. Keep going.
                  </p>
                )}

                <div>
                  <p className="eyebrow">Recommended next steps</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-navy-800">
                    {summary.risk?.recommendations?.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>

                <Link
                  to="/portal/assistant"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm font-medium text-brand-800 transition-colors hover:bg-brand-100"
                >
                  <SparkIcon size={15} />
                  Ask the AI assistant
                </Link>
              </div>
            </Card>
          </div>

          <div className="grid items-start gap-4 xl:grid-cols-3">
            <Card>
              <CardHeader
                action={
                  <Link
                    to="/portal/assignments"
                    className="text-xs font-semibold text-brand-700 hover:underline"
                  >
                    All work
                  </Link>
                }
              >
                <CardTitle>Assignment queue</CardTitle>
                <CardDescription>Soonest deadline first</CardDescription>
              </CardHeader>

              <ul className="divide-y divide-line/80">
                {summary.assignments.length === 0 && (
                  <li className="px-5 py-8 text-center text-sm text-muted">
                    No assignments have been set for your courses.
                  </li>
                )}
                {summary.assignments.slice(0, 5).map((item) => (
                  <li key={item.id} className="px-5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 flex-1 text-sm font-medium text-navy-900">
                        {item.title}
                      </p>
                      <Badge
                        variant={
                          item.submission
                            ? item.submission.status === 'graded'
                              ? 'success'
                              : 'brand'
                            : item.overdue
                              ? 'danger'
                              : 'warning'
                        }
                        size="sm"
                      >
                        {item.submission
                          ? item.submission.status === 'graded'
                            ? 'Graded'
                            : 'Submitted'
                          : item.overdue
                            ? 'Overdue'
                            : 'Open'}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {item.course} · due {formatDate(item.dueDate)}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent marks</CardTitle>
                <CardDescription>Latest recorded assessments</CardDescription>
              </CardHeader>

              <ul className="divide-y divide-line/80">
                {summary.marks.slice(0, 5).map((mark) => (
                  <li key={mark.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-navy-900">
                        {mark.title}
                      </span>
                      <span className="block text-xs text-muted">
                        {mark.assessment} · {formatDate(mark.recordedOn)}
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-navy-800 tabular">
                      {mark.score}/{mark.maxScore}
                    </span>
                  </li>
                ))}
                {summary.marks.length === 0 && (
                  <li className="px-5 py-8 text-center text-sm text-muted">
                    No marks are recorded yet.
                  </li>
                )}
              </ul>
            </Card>

            <Card>
              <CardHeader
                action={
                  <Link
                    to="/portal/planner"
                    className="text-xs font-semibold text-brand-700 hover:underline"
                  >
                    Planner
                  </Link>
                }
              >
                <CardTitle>Academic calendar</CardTitle>
                <CardDescription>Upcoming events for the department</CardDescription>
              </CardHeader>

              <ul className="divide-y divide-line/80">
                {summary.upcomingEvents.map((event) => (
                  <li key={event._id} className="flex items-start gap-3 px-5 py-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-navy-100 text-navy-700">
                      <CalendarIcon size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-navy-900">
                        {event.title}
                      </span>
                      <span className="block text-xs text-muted">
                        {formatDate(event.date)}
                        {event.venue ? ` · ${event.venue}` : ''}
                      </span>
                    </span>
                  </li>
                ))}
                {summary.upcomingEvents.length === 0 && (
                  <li className="px-5 py-8 text-center text-sm text-muted">
                    No upcoming events are listed.
                  </li>
                )}
              </ul>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
