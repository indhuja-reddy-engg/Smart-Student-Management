import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import ProgressBar from '../components/ui/ProgressBar';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { fetchSyllabusOverview } from '../api/syllabus.api';
import { formatDate, formatPercent } from '../lib/format';
import { progressTone } from '../lib/syllabus';
import { BookIcon, ClipboardIcon, TrendIcon, WarningIcon } from '../components/icons';

/** Admin overview: completion by faculty and by course, plus overdue work. */
export default function TeachingProgressPage() {
  const load = useCallback(() => fetchSyllabusOverview(), []);
  const { data, loading, error, reload } = useApi(load);
  const overview = data?.data;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Teaching · Progress"
        title="Teaching progress overview"
        description="Total assigned syllabi, completion by faculty and course, and the topics that are overdue."
        actions={
          <Link
            to="/syllabus"
            className="text-xs font-semibold text-brand-700 hover:underline"
          >
            Open syllabus management
          </Link>
        }
      />

      {loading && (
        <Card>
          <LoadingState rows={5} />
        </Card>
      )}

      {error && (
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      )}

      {overview && overview.totals.syllabi === 0 && (
        <Card>
          <EmptyState
            icon={<BookIcon />}
            title="No syllabi assigned yet"
            description="Create a syllabus in syllabus management. Progress appears here once a faculty member starts marking topics complete."
            action={
              <Link to="/syllabus" className="text-sm font-semibold text-brand-700 hover:underline">
                Go to syllabus management
              </Link>
            }
          />
        </Card>
      )}

      {overview && overview.totals.syllabi > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Assigned syllabi"
              value={overview.totals.syllabi}
              hint={`${overview.totals.totalTopics} topics in total`}
              icon={<BookIcon size={16} />}
              tone="navy"
            />
            <StatCard
              label="Overall completion"
              value={formatPercent(overview.totals.completionPct)}
              hint={`${overview.totals.completedTopics} of ${overview.totals.totalTopics} topics done`}
              icon={<TrendIcon size={16} />}
              tone="success"
            />
            <StatCard
              label="Pending topics"
              value={overview.totals.pendingTopics}
              hint="not completed yet"
              icon={<ClipboardIcon size={16} />}
              tone="brand"
            />
            <StatCard
              label="Overdue topics"
              value={overview.totals.overdueTopics}
              hint="pending past the planned date"
              icon={<WarningIcon size={16} />}
              tone={overview.totals.overdueTopics > 0 ? 'danger' : 'success'}
            />
          </div>

          <div className="grid items-start gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Faculty-wise completion</CardTitle>
                <CardDescription>Progress for each faculty member with an assigned syllabus</CardDescription>
              </CardHeader>

              <Table>
                <THead>
                  <Tr>
                    <Th>Faculty</Th>
                    <Th align="center">Syllabi</Th>
                    <Th>Completed</Th>
                    <Th align="center">Overdue</Th>
                  </Tr>
                </THead>
                <TBody>
                  {overview.facultyWise.map((row) => (
                    <Tr key={row.id}>
                      <Td>
                        <p className="font-medium text-navy-900">{row.name}</p>
                        <p className="text-xs text-muted">{row.employeeId || row.department || '—'}</p>
                      </Td>
                      <Td align="center" className="tabular text-muted">
                        {row.syllabi}
                      </Td>
                      <Td>
                        <div className="flex items-center gap-2">
                          <ProgressBar
                            value={row.completionPct}
                            tone={progressTone(row.completionPct)}
                            className="w-24"
                          />
                          <span className="text-xs font-semibold text-navy-800 tabular">
                            {formatPercent(row.completionPct)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {row.completedTopics} of {row.totalTopics} topics
                        </p>
                      </Td>
                      <Td align="center">
                        {row.overdueTopics > 0 ? (
                          <Badge variant="danger" size="sm" dot>
                            {row.overdueTopics}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted">0</span>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Course-wise progress</CardTitle>
                <CardDescription>Completion for each course that has a syllabus</CardDescription>
              </CardHeader>

              <Table>
                <THead>
                  <Tr>
                    <Th>Course</Th>
                    <Th>Faculty</Th>
                    <Th>Completion</Th>
                    <Th align="center">Pending</Th>
                  </Tr>
                </THead>
                <TBody>
                  {overview.courseWise.map((row) => (
                    <Tr key={row.id}>
                      <Td>
                        <p className="font-medium text-navy-900">{row.code}</p>
                        <p className="text-xs text-muted">{row.title}</p>
                      </Td>
                      <Td className="max-w-[180px] whitespace-normal text-xs text-muted">
                        {row.faculty.join(', ') || '—'}
                      </Td>
                      <Td>
                        <div className="flex items-center gap-2">
                          <ProgressBar
                            value={row.completionPct}
                            tone={progressTone(row.completionPct)}
                            className="w-24"
                          />
                          <span className="text-xs font-semibold text-navy-800 tabular">
                            {formatPercent(row.completionPct)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {row.completedTopics} of {row.totalTopics} topics
                        </p>
                      </Td>
                      <Td align="center">
                        <span className="text-xs font-semibold text-navy-800 tabular">
                          {row.pendingTopics}
                        </span>
                        {row.overdueTopics > 0 && (
                          <p className="mt-1">
                            <Badge variant="danger" size="sm">
                              {row.overdueTopics} overdue
                            </Badge>
                          </p>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </Card>
          </div>

          <Card>
            <CardHeader
              action={
                <Badge variant={overview.overdueTopics.length > 0 ? 'danger' : 'success'} size="sm" dot>
                  {overview.overdueTopics.length} overdue
                </Badge>
              }
            >
              <CardTitle>Overdue topics</CardTitle>
              <CardDescription>Pending topics whose planned date has passed</CardDescription>
            </CardHeader>

            <Table>
              <THead>
                <Tr>
                  <Th>Course</Th>
                  <Th>Faculty</Th>
                  <Th>Unit</Th>
                  <Th>Topic</Th>
                  <Th>Planned date</Th>
                </Tr>
              </THead>
              <TBody>
                {overview.overdueTopics.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-muted">
                      No topic is overdue. Every planned topic is completed or still ahead.
                    </td>
                  </tr>
                )}
                {overview.overdueTopics.map((topic) => (
                  <Tr key={`${topic.syllabusId}-${topic.id}`}>
                    <Td>
                      <p className="font-medium text-navy-900">{topic.course.code}</p>
                      <p className="text-xs text-muted">{topic.course.title}</p>
                    </Td>
                    <Td className="text-muted">{topic.faculty.name}</Td>
                    <Td className="text-muted">
                      Unit {topic.unitNumber}
                      <p className="text-xs text-muted">{topic.unitTitle}</p>
                    </Td>
                    <Td className="max-w-[260px] whitespace-normal font-medium text-navy-900">
                      {topic.title}
                    </Td>
                    <Td>
                      <Badge variant="danger" size="sm" dot>
                        {formatDate(topic.plannedDate)}
                      </Badge>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
