import { useCallback } from 'react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import ProgressBar from '../components/ui/ProgressBar';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { fetchMonthlyAttendance, fetchShortage, fetchStudentSummary } from '../api/features.api';
import { formatPercent } from '../lib/format';
import { attendanceTone } from '../lib/risk';
import { AttendanceIcon, CheckIcon, WarningIcon, CalendarIcon } from '../components/icons';

/** Attendance for the signed-in student, with the shortage calculation. */
export default function MyAttendancePage() {
  const summary = useApi(useCallback(() => fetchStudentSummary(), []));
  const studentId = summary.data?.data?.student?.id;

  const shortage = useApi(
    useCallback(
      () => (studentId ? fetchShortage(studentId) : Promise.resolve({ data: null })),
      [studentId]
    )
  );
  const monthly = useApi(
    useCallback(
      () => (studentId ? fetchMonthlyAttendance(studentId) : Promise.resolve({ data: [] })),
      [studentId]
    )
  );

  const data = shortage.data?.data;
  const months = monthly.data?.data || [];
  const overall = data?.overall;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Academic · Attendance"
        title="My attendance"
        description="Class-by-class attendance from the register. The calculator uses your real counts, not an estimate."
      />

      {summary.loading && (
        <Card>
          <LoadingState rows={5} />
        </Card>
      )}

      {summary.error && (
        <Card>
          <ErrorState message={summary.error} onRetry={summary.reload} />
        </Card>
      )}

      {overall && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Current attendance"
              value={formatPercent(overall.pct)}
              hint={`${overall.attended} of ${overall.total} classes`}
              icon={<AttendanceIcon size={16} />}
              tone={overall.pct < data.target ? 'danger' : 'brand'}
            />
            <StatCard
              label={`To reach ${data.target}%`}
              value={overall.needed > 0 ? `${overall.needed} classes` : 'Reached'}
              hint="attend them in a row"
              icon={<CheckIcon size={16} />}
              tone={overall.needed > 0 ? 'warning' : 'success'}
            />
            <StatCard
              label="Can still miss"
              value={overall.canMiss}
              hint="classes and stay at target"
              icon={<WarningIcon size={16} />}
              tone={overall.canMiss === 0 ? 'danger' : 'navy'}
            />
            <StatCard
              label="Target"
              value={`${data.target}%`}
              hint="department requirement"
              icon={<CalendarIcon size={16} />}
              tone="navy"
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>How the shortage figure is calculated</CardTitle>
              <CardDescription>
                Each class you attend adds one attended and one total class.
              </CardDescription>
            </CardHeader>
            <div className="space-y-2 px-5 py-4 text-sm text-navy-800">
              <p className="rounded-md bg-canvas/70 px-3 py-2 font-mono text-xs text-navy-900">
                needed = ceil((target × total − 100 × attended) ÷ (100 − target))
              </p>
              <p className="text-muted">
                At {data.target}% this simplifies to 3 × total − 4 × attended. With{' '}
                {overall.attended} attended of {overall.total} classes, you need{' '}
                <span className="font-semibold text-navy-900">{overall.needed}</span> more
                classes in a row to reach the requirement.
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader
              action={
                <Badge variant="navy" size="sm">
                  {data.courses.length} courses
                </Badge>
              }
            >
              <CardTitle>Course by course</CardTitle>
              <CardDescription>Lowest attendance first</CardDescription>
            </CardHeader>

            <Table>
              <THead>
                <Tr>
                  <Th>Course</Th>
                  <Th align="center">Attended</Th>
                  <Th>Attendance</Th>
                  <Th align="center">Needed</Th>
                  <Th align="center">Can miss</Th>
                  <Th align="center">Status</Th>
                </Tr>
              </THead>
              <TBody>
                {data.courses.map((course) => (
                  <Tr key={course.id}>
                    <Td>
                      <p className="font-medium text-navy-900">{course.title}</p>
                      <p className="text-xs text-muted">{course.code}</p>
                    </Td>
                    <Td align="center" className="tabular text-muted">
                      {course.attended}/{course.total}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <ProgressBar
                          value={course.pct}
                          tone={attendanceTone(course.pct)}
                          className="w-20"
                        />
                        <span className="text-xs font-semibold text-navy-800 tabular">
                          {formatPercent(course.pct)}
                        </span>
                      </div>
                    </Td>
                    <Td align="center" className="tabular">
                      {course.needed > 0 ? course.needed : '—'}
                    </Td>
                    <Td align="center" className="tabular">
                      {course.canMiss}
                    </Td>
                    <Td align="center">
                      <Badge
                        variant={course.pct < data.target ? 'danger' : 'success'}
                        size="sm"
                        dot
                      >
                        {course.pct < data.target ? 'Shortage' : 'OK'}
                      </Badge>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Monthly history</CardTitle>
              <CardDescription>Share of classes attended each month</CardDescription>
            </CardHeader>

            {monthly.loading && <LoadingState rows={3} />}

            {!monthly.loading && months.length === 0 && (
              <p className="px-5 py-8 text-center text-sm text-muted">
                No attendance history is recorded yet.
              </p>
            )}

            <ul className="space-y-3 px-5 py-4">
              {months.map((month) => (
                <li key={month.month}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-navy-800">
                      {new Intl.DateTimeFormat('en-GB', {
                        month: 'long',
                        year: 'numeric',
                      }).format(new Date(month.month))}
                    </span>
                    <span className="text-muted">
                      {month.present} of {month.total} · {month.absent} absent
                      {month.late ? ` · ${month.late} late` : ''}
                    </span>
                  </div>
                  <ProgressBar value={month.pct} tone={attendanceTone(month.pct)} />
                  <p className="mt-0.5 text-right text-[11px] font-semibold text-navy-800 tabular">
                    {formatPercent(month.pct)}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
