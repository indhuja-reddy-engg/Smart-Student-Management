import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import ProgressBar from '../components/ui/ProgressBar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { fetchFacultySummary } from '../api/features.api';
import { fetchMySyllabusSummary } from '../api/syllabus.api';
import { formatDate, formatPercent } from '../lib/format';
import { attendanceTone, scoreTone } from '../lib/risk';
import {
  AttendanceIcon,
  ClipboardIcon,
  StudentsIcon,
  TrendIcon,
  WarningIcon,
} from '../components/icons';

export default function FacultyHomePage() {
  const load = useCallback(() => fetchFacultySummary(), []);
  const { data, loading, error, reload } = useApi(load);
  const summary = data?.data;

  const syllabusLoad = useCallback(() => fetchMySyllabusSummary(), []);
  const syllabus = useApi(syllabusLoad);
  const syllabusSummary = syllabus.data?.data;

  const courseAverage = summary
    ? Math.round(
        (summary.courses.reduce((sum, course) => sum + course.attendancePct, 0) /
          Math.max(1, summary.courses.length)) * 10
      ) / 10
    : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Faculty · Teaching overview"
        title={summary ? `Welcome, ${summary.faculty.name}` : 'Teaching overview'}
        description="Your courses, the students enrolled in them and the work waiting for evaluation."
      />

      {/* Mentorship shortcuts */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <div className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Mentorship</p>
            <CardTitle>My Mentees</CardTitle>
            <CardDescription>View students assigned to you and add follow-up notes.</CardDescription>
            <Link
              to="/faculty/mentees"
              className="mt-4 inline-flex rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
            >
              View my mentees
            </Link>
          </div>
        </Card>

        <Card>
          <div className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Meetings</p>
            <CardTitle>Meeting Requests</CardTitle>
            <CardDescription>Review student requests and manage meeting status.</CardDescription>
            <Link
              to="/mentorship/requests"
              className="mt-4 inline-flex rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-navy-800 hover:bg-canvas"
            >
              Manage requests
            </Link>
          </div>
        </Card>
      </div>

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
            <StatCard label="My courses" value={summary.courses.length} hint={summary.faculty.designation} icon={<TrendIcon size={16} />} tone="navy" />
            <StatCard label="Students taught" value={summary.students} hint="across your courses" icon={<StudentsIcon size={16} />} tone="brand" />
            <StatCard label="Average attendance" value={formatPercent(courseAverage)} hint="all sessions you teach" icon={<AttendanceIcon size={16} />} tone="success" />
            <StatCard label="Waiting to evaluate" value={summary.pendingEvaluations} hint="submitted assignments" icon={<ClipboardIcon size={16} />} tone={summary.pendingEvaluations > 0 ? 'warning' : 'success'} />
          </div>

          <Card>
            <CardHeader action={<Link to="/attendance" className="text-xs font-semibold text-brand-700 hover:underline">Mark attendance</Link>}>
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
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-muted">No courses are assigned to you yet.</td>
                  </tr>
                )}
                {summary.courses.map((course) => (
                  <Tr key={course.id}>
                    <Td>
                      <p className="font-medium text-navy-900">{course.title}</p>
                      <p className="text-xs text-muted">{course.code}</p>
                    </Td>
                    <Td className="text-muted tabular">{course.credits}</Td>
                    <Td align="center" className="text-muted tabular">{course.sessions}</Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <ProgressBar value={course.attendancePct} tone={attendanceTone(course.attendancePct)} className="w-20" />
                        <span className="text-xs font-semibold text-navy-800 tabular">{formatPercent(course.attendancePct)}</span>
                      </div>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <ProgressBar value={course.averageScore} tone={scoreTone(course.averageScore)} className="w-20" />
                        <span className="text-xs font-semibold text-navy-800 tabular">{formatPercent(course.averageScore)}</span>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </Card>

          <Card>
            <CardHeader
              action={
                <Link
                  to="/my-syllabus"
                  className="text-xs font-semibold text-brand-700 hover:underline"
                >
                  Open my syllabus
                </Link>
              }
            >
              <CardTitle>My syllabus</CardTitle>
              <CardDescription>Syllabus completion and the topics planned for today</CardDescription>
            </CardHeader>

            <CardContent>
              {syllabus.loading && <LoadingState rows={3} />}

              {syllabus.error && (
                <p className="text-sm text-muted">
                  Could not load syllabus progress. {syllabus.error}
                </p>
              )}

              {syllabusSummary && (
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted">Overall completion</span>
                      <span className="font-semibold text-navy-900 tabular">
                        {formatPercent(syllabusSummary.stats.completionPct)}
                      </span>
                    </div>
                    <ProgressBar
                      value={syllabusSummary.stats.completionPct}
                      tone={
                        syllabusSummary.stats.completionPct >= 75
                          ? 'success'
                          : syllabusSummary.stats.completionPct >= 40
                            ? 'warning'
                            : 'brand'
                      }
                    />
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="success" size="sm" dot>
                        Completed {syllabusSummary.stats.completedTopics}
                      </Badge>
                      <Badge variant="neutral" size="sm" dot>
                        Pending {syllabusSummary.stats.pendingTopics}
                      </Badge>
                      {syllabusSummary.stats.overdueTopics > 0 && (
                        <Badge variant="danger" size="sm" dot>
                          Overdue {syllabusSummary.stats.overdueTopics}
                        </Badge>
                      )}
                      <Badge variant="brand" size="sm" dot>
                        Today {syllabusSummary.stats.todayTopics}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                      Today's teaching plan
                    </p>
                    {syllabusSummary.todayTopics.length === 0 ? (
                      <p className="text-sm text-muted">No topics are planned for today.</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {syllabusSummary.todayTopics.slice(0, 3).map((topic) => (
                          <li
                            key={`${topic.syllabusId}-${topic.id}`}
                            className="flex items-center justify-between gap-3 text-sm"
                          >
                            <span className="min-w-0 flex-1 truncate text-navy-900">
                              <span className="font-medium">{topic.course.code}</span> · {topic.title}
                            </span>
                            <Badge
                              variant={topic.status === 'completed' ? 'success' : 'neutral'}
                              size="sm"
                              dot
                            >
                              {topic.status === 'completed' ? 'Completed' : 'Pending'}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                    <Link
                      to="/teaching-plan"
                      className="mt-3 inline-block text-xs font-semibold text-brand-700 hover:underline"
                    >
                      Open today's teaching plan
                    </Link>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid items-start gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader action={<Link to="/risk" className="text-xs font-semibold text-brand-700 hover:underline">Risk centre</Link>}>
                <CardTitle>Students needing attention</CardTitle>
                <CardDescription>Below a threshold, or with overdue work</CardDescription>
              </CardHeader>
              <ul className="divide-y divide-line/80">
                {summary.attention.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">No student in your courses is below a threshold.</li>}
                {summary.attention.map((student) => (
                  <li key={student.id}>
                    <Link to={`/students/${student.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-canvas/50">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-navy-900">{student.name}</span>
                        <span className="block text-xs text-muted">{student.rollNumber} · {formatPercent(student.attendancePct)} attendance</span>
                      </span>
                      <Badge variant={student.band === 'high' ? 'danger' : 'warning'} size="sm" dot>
                        {student.band === 'high' ? 'High risk' : 'Medium risk'}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <CardHeader action={<Link to="/assignments" className="text-xs font-semibold text-brand-700 hover:underline">Assignments</Link>}>
                <CardTitle>Next deadlines</CardTitle>
                <CardDescription>Work you set for your courses</CardDescription>
              </CardHeader>
              <ul className="divide-y divide-line/80">
                {summary.upcomingDeadlines.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">No open deadlines. Create an assignment to give students a target.</li>}
                {summary.upcomingDeadlines.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-navy-900">{item.title}</span>
                      <span className="block text-xs text-muted">{item.course}</span>
                    </span>
                    <span className="text-xs font-semibold text-navy-800">{formatDate(item.dueDate)}</span>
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
