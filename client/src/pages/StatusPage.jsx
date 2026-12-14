import { useCallback } from 'react';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { fetchStatus } from '../api/academics.api';
import { formatNumber, formatTime } from '../lib/format';
import { RefreshIcon, ServerIcon } from '../components/icons';

const countLabels = {
  students: 'Students',
  courses: 'Courses',
  attendance: 'Attendance records',
  marks: 'Assessment marks',
  activities: 'Activity entries',
  events: 'Calendar events',
};

const formatUptime = (seconds) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
};

export default function StatusPage() {
  const load = useCallback(() => fetchStatus(), []);
  const { data, loading, error, reload } = useApi(load);
  const status = data?.data;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration · System"
        title="System status"
        description="Live information from the API: database connection, record counts and server process."
        actions={
          <Button
            variant="outline"
            onClick={reload}
            loading={loading}
            leftIcon={<RefreshIcon size={15} />}
          >
            Check again
          </Button>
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

      {status && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-5">
              <p className="eyebrow">Database</p>
              <div className="mt-2 flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-md bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-700/15">
                  <ServerIcon size={16} />
                </span>
                <Badge variant={status.database === 'connected' ? 'success' : 'danger'} dot>
                  {status.database}
                </Badge>
              </div>
              <p className="mt-3 text-xs text-muted">MongoDB · smart_student</p>
            </Card>

            <Card className="p-5">
              <p className="eyebrow">Environment</p>
              <p className="mt-2 font-display text-2xl font-semibold capitalize text-navy-900">
                {status.environment}
              </p>
              <p className="mt-3 text-xs text-muted">Node {status.node}</p>
            </Card>

            <Card className="p-5">
              <p className="eyebrow">API uptime</p>
              <p className="mt-2 font-display text-2xl font-semibold text-navy-900 tabular">
                {formatUptime(status.uptimeSeconds)}
              </p>
              <p className="mt-3 text-xs text-muted">Since the last restart</p>
            </Card>

            <Card className="p-5">
              <p className="eyebrow">Last checked</p>
              <p className="mt-2 font-display text-2xl font-semibold text-navy-900">
                {formatTime(status.checkedAt)}
              </p>
              <p className="mt-3 text-xs text-muted">{new Date(status.checkedAt).toDateString()}</p>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Stored records</CardTitle>
              <CardDescription>Counts read directly from the database</CardDescription>
            </CardHeader>
            <dl className="grid gap-x-6 gap-y-0 px-5 py-2 sm:grid-cols-2 xl:grid-cols-3">
              {Object.entries(status.counts).map(([key, value]) => (
                <div
                  key={key}
                  className="flex items-center justify-between border-b border-line/70 py-3"
                >
                  <dt className="text-sm text-muted">{countLabels[key] || key}</dt>
                  <dd className="font-display text-lg font-semibold text-navy-900 tabular">
                    {formatNumber(value)}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </>
      )}
    </div>
  );
}
