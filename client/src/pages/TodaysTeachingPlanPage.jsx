import { useCallback, useState } from 'react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import TopicCompleteModal from '../components/syllabus/TopicCompleteModal';
import useApi from '../hooks/useApi';
import { fetchMySyllabusSummary } from '../api/syllabus.api';
import { formatDate, formatPercent } from '../lib/format';
import { statusLabel, statusVariant } from '../lib/syllabus';
import { CalendarIcon, CheckIcon, ClockIcon, WarningIcon } from '../components/icons';

function TopicLines({ topics, emptyText, onComplete, showAction = true }) {
  if (topics.length === 0) {
    return <p className="px-5 py-8 text-center text-sm text-muted">{emptyText}</p>;
  }

  return (
    <ul className="divide-y divide-line/80">
      {topics.map((topic) => (
        <li
          key={`${topic.syllabusId}-${topic.id}`}
          className="flex flex-wrap items-start justify-between gap-3 px-5 py-3"
        >
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-navy-900">{topic.title}</p>
            <p className="mt-0.5 text-xs text-muted">
              {topic.course.code} · {topic.course.title} · Unit {topic.unitNumber}:{' '}
              {topic.unitTitle}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Planned {formatDate(topic.plannedDate)}
              {topic.estimatedDuration ? ` · ${topic.estimatedDuration} min` : ''}
              {topic.status === 'completed' && topic.completedAt
                ? ` · completed ${formatDate(topic.completedAt)}`
                : ''}
            </p>
            {topic.completionNote && (
              <p className="mt-1 text-xs text-navy-700">Note: {topic.completionNote}</p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge variant={statusVariant(topic.status)} size="sm" dot>
              {statusLabel(topic.status)}
            </Badge>
            {showAction && topic.status !== 'completed' && (
              <Button size="sm" variant="outline" onClick={() => onComplete(topic)}>
                Mark completed
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Faculty view: what to teach today, what is overdue and what comes next. */
export default function TodaysTeachingPlanPage() {
  const load = useCallback(() => fetchMySyllabusSummary(), []);
  const { data, loading, error, reload } = useApi(load);
  const summary = data?.data;

  const [target, setTarget] = useState(null);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="My teaching · Today"
        title="Today's teaching plan"
        description="Topics planned for today, topic work that is overdue and the topics coming up next."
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

      {summary && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Today's topics"
              value={summary.stats.todayTopics}
              hint="still pending today"
              icon={<CalendarIcon size={16} />}
              tone="brand"
            />
            <StatCard
              label="Overdue topics"
              value={summary.stats.overdueTopics}
              hint="pending past the planned date"
              icon={<WarningIcon size={16} />}
              tone={summary.stats.overdueTopics > 0 ? 'danger' : 'success'}
            />
            <StatCard
              label="Upcoming topics"
              value={summary.stats.upcomingTopics}
              hint="planned after today"
              icon={<ClockIcon size={16} />}
              tone="navy"
            />
            <StatCard
              label="Syllabus completion"
              value={formatPercent(summary.stats.completionPct)}
              hint={`${summary.stats.completedTopics} of ${summary.stats.totalTopics} topics done`}
              icon={<CheckIcon size={16} />}
              tone="success"
            />
          </div>

          {summary.syllabi.length === 0 && (
            <Card>
              <p className="px-5 py-10 text-center text-sm text-muted">
                No syllabus is assigned to your account yet.
              </p>
            </Card>
          )}

          {summary.syllabi.length > 0 && (
            <div className="grid items-start gap-4 xl:grid-cols-2">
              <div className="space-y-4">
                <Card>
                  <CardHeader
                    action={
                      <Badge variant="brand" size="sm" dot>
                        Today
                      </Badge>
                    }
                  >
                    <CardTitle>Today's topics</CardTitle>
                    <CardDescription>Topics planned for today across your syllabi</CardDescription>
                  </CardHeader>
                  <TopicLines
                    topics={summary.todayTopics || []}
                    emptyText="No topics are planned for today."
                    onComplete={setTarget}
                  />
                </Card>

                <Card>
                  <CardHeader
                    action={
                      <Badge
                        variant={summary.overdueTopics.length > 0 ? 'danger' : 'success'}
                        size="sm"
                        dot
                      >
                        {summary.overdueTopics.length} overdue
                      </Badge>
                    }
                  >
                    <CardTitle>Overdue and pending work</CardTitle>
                    <CardDescription>Pending topics whose planned date has passed</CardDescription>
                  </CardHeader>
                  <TopicLines
                    topics={summary.overdueTopics}
                    emptyText="No overdue topics. You are up to date."
                    onComplete={setTarget}
                  />
                </Card>
              </div>

              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Upcoming topics</CardTitle>
                    <CardDescription>Planned after today, earliest first</CardDescription>
                  </CardHeader>
                  <TopicLines
                    topics={summary.upcomingTopics}
                    emptyText="No upcoming topics are scheduled."
                    showAction={false}
                  />
                </Card>

                <Card>
                  <CardHeader
                    action={
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted">
                          {formatPercent(summary.stats.completionPct)}
                        </span>
                        <Badge variant="success" size="sm" dot>
                          {summary.stats.completedTopics} completed
                        </Badge>
                      </div>
                    }
                  >
                    <CardTitle>Recently completed topics</CardTitle>
                    <CardDescription>Your own completion notes and dates</CardDescription>
                  </CardHeader>
                  <TopicLines
                    topics={summary.recentCompleted || []}
                    emptyText="No topic has been marked completed yet."
                    showAction={false}
                  />
                </Card>
              </div>
            </div>
          )}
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
