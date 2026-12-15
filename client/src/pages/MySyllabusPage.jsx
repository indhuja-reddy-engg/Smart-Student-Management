import { useCallback, useState } from 'react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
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
import TopicCompleteModal from '../components/syllabus/TopicCompleteModal';
import useApi from '../hooks/useApi';
import { fetchSyllabi } from '../api/syllabus.api';
import { formatDate, formatPercent } from '../lib/format';
import {
  durationLabel,
  progressTone,
  statusLabel,
  statusVariant,
} from '../lib/syllabus';
import { BookIcon, CheckIcon, ClockIcon, WarningIcon } from '../components/icons';

/** Faculty view: only the syllabi assigned to the signed-in account. */
export default function MySyllabusPage() {
  const load = useCallback(() => fetchSyllabi(), []);
  const { data, loading, error, reload } = useApi(load);
  const syllabi = data?.data || [];

  const topics = syllabi.flatMap((syllabus) => syllabus.topics);
  const totals = {
    total: topics.length,
    completed: topics.filter((topic) => topic.status === 'completed').length,
    pending: topics.filter((topic) => topic.status !== 'completed').length,
    overdue: topics.filter((topic) => topic.status === 'overdue').length,
    completionPct: topics.length
      ? Math.round(
          (topics.filter((topic) => topic.status === 'completed').length / topics.length) * 1000
        ) / 10
      : 0,
  };

  const [target, setTarget] = useState(null);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="My teaching · Syllabus"
        title="My syllabus"
        description="The courses and topics assigned to you. Mark a topic completed when you finish teaching it."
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

      {!loading && !error && syllabi.length === 0 && (
        <Card>
          <EmptyState
            icon={<BookIcon />}
            title="No syllabus assigned yet"
            description="When the academic office assigns a syllabus to your account, it will appear here with its topics and dates."
          />
        </Card>
      )}

      {syllabi.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="My syllabi"
              value={syllabi.length}
              hint={`${totals.total} topics in total`}
              icon={<BookIcon size={16} />}
              tone="navy"
            />
            <StatCard
              label="Syllabus completion"
              value={formatPercent(totals.completionPct)}
              hint={`${totals.completed} of ${totals.total} topics done`}
              icon={<CheckIcon size={16} />}
              tone="success"
            />
            <StatCard
              label="Pending topics"
              value={totals.pending}
              hint="still to teach"
              icon={<ClockIcon size={16} />}
              tone="brand"
            />
            <StatCard
              label="Overdue topics"
              value={totals.overdue}
              hint="pending past the planned date"
              icon={<WarningIcon size={16} />}
              tone={totals.overdue > 0 ? 'danger' : 'success'}
            />
          </div>

          {syllabi.map((syllabus) => (
            <Card key={syllabus.id}>
              <CardHeader
                action={
                  <Badge variant="brand" size="sm">
                    {syllabus.academicYear} · Sem {syllabus.semester}
                  </Badge>
                }
              >
                <CardTitle>
                  {syllabus.course.code} · {syllabus.course.title}
                </CardTitle>
                <CardDescription>
                  {syllabus.progress.completed} of {syllabus.progress.total} topics completed
                </CardDescription>
              </CardHeader>

              <div className="space-y-3 border-b border-line px-5 py-4">
                <div className="flex items-center gap-3">
                  <ProgressBar
                    value={syllabus.progress.completionPct}
                    tone={progressTone(syllabus.progress.completionPct)}
                    className="flex-1"
                  />
                  <span className="text-sm font-semibold text-navy-900 tabular">
                    {formatPercent(syllabus.progress.completionPct)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="success" size="sm" dot>
                    Completed {syllabus.progress.completed}
                  </Badge>
                  <Badge variant="neutral" size="sm" dot>
                    Pending {syllabus.progress.pending}
                  </Badge>
                  {syllabus.progress.overdue > 0 && (
                    <Badge variant="danger" size="sm" dot>
                      Overdue {syllabus.progress.overdue}
                    </Badge>
                  )}
                </div>
              </div>

              <Table>
                <THead>
                  <Tr>
                    <Th>Unit</Th>
                    <Th>Topic</Th>
                    <Th>Planned date</Th>
                    <Th align="center">Duration</Th>
                    <Th>Status</Th>
                    <Th align="right">Action</Th>
                  </Tr>
                </THead>
                <TBody>
                  {syllabus.topics.map((topic) => (
                    <Tr key={topic.id}>
                      <Td className="text-muted">
                        Unit {topic.unitNumber}
                        <p className="text-xs text-muted">{topic.unitTitle}</p>
                      </Td>
                      <Td className="max-w-[320px] whitespace-normal">
                        <p className="font-medium text-navy-900">{topic.title}</p>
                        {topic.description && (
                          <p className="mt-0.5 text-xs text-muted">{topic.description}</p>
                        )}
                        {topic.completionNote && (
                          <p className="mt-1 text-xs text-navy-700">
                            Teaching note: {topic.completionNote}
                          </p>
                        )}
                      </Td>
                      <Td className="text-muted">
                        {formatDate(topic.plannedDate)}
                        {topic.isToday && (
                          <p className="mt-1">
                            <Badge variant="brand" size="sm" dot>
                              Today
                            </Badge>
                          </p>
                        )}
                      </Td>
                      <Td align="center" className="text-muted tabular">
                        {durationLabel(topic.estimatedDuration)}
                      </Td>
                      <Td>
                        <Badge variant={statusVariant(topic.status)} size="sm" dot>
                          {statusLabel(topic.status)}
                        </Badge>
                        {topic.status === 'completed' && topic.completedAt && (
                          <p className="mt-1 text-[11px] text-muted">
                            {formatDate(topic.completedAt)}
                            {topic.completedByName ? ` · ${topic.completedByName}` : ''}
                          </p>
                        )}
                      </Td>
                      <Td align="right">
                        {topic.status === 'completed' ? (
                          <span className="text-xs text-muted">Completed</span>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setTarget({
                                ...topic,
                                syllabusId: syllabus.id,
                                course: syllabus.course,
                              })
                            }
                          >
                            Mark completed
                          </Button>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </Card>
          ))}

          <p className="text-xs text-muted">
            You can mark your own topics completed. Only the academic office can change the
            syllabus structure or reassign it.
          </p>
        </>
      )}

      <TopicCompleteModal
        key={target?.id || 'none'}
        topic={target}
        onClose={() => setTarget(null)}
        onCompleted={reload}
      />
    </div>
  );
}
