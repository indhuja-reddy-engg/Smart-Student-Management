import { useCallback, useState } from 'react';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import Select from '../components/ui/Select';
import { Card } from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import Pagination from '../components/Pagination';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { fetchActivity } from '../api/academics.api';
import { formatDate, formatTime, timeAgo } from '../lib/format';

const typeVariant = {
  enrollment: 'brand',
  attendance: 'warning',
  results: 'navy',
  course: 'success',
  system: 'neutral',
};

const typeOptions = [
  { value: 'enrollment', label: 'Enrolment' },
  { value: 'attendance', label: 'Attendance' },
  { value: 'results', label: 'Results' },
  { value: 'course', label: 'Courses' },
  { value: 'system', label: 'System' },
];

export default function ActivityPage() {
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(() => fetchActivity({ type, page, limit: 12 }), [type, page]);
  const { data, loading, error, reload } = useApi(load);

  const rows = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration · Activity"
        title="Activity log"
        description="Every enrolment, attendance change and result update recorded by the academic office."
        actions={
          <Select
            aria-label="Filter activity by type"
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setPage(1);
            }}
            placeholder="All activity"
            options={typeOptions}
            wrapperClassName="w-44"
          />
        }
      />

      <Card>
        {loading && <LoadingState rows={8} />}
        {error && <ErrorState message={error} onRetry={reload} />}

        {!loading && !error && (
          <>
            <Table>
              <THead>
                <Tr>
                  <Th>Action</Th>
                  <Th>Type</Th>
                  <Th>Record</Th>
                  <Th>By</Th>
                  <Th align="right">When</Th>
                </Tr>
              </THead>
              <TBody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-sm text-muted">
                      No activity of this type has been recorded.
                    </td>
                  </tr>
                )}

                {rows.map((item) => (
                  <Tr key={item.id}>
                    <Td className="max-w-md whitespace-normal">
                      <p className="text-sm text-navy-900">{item.action}</p>
                    </Td>
                    <Td>
                      <Badge variant={typeVariant[item.type] || 'neutral'} size="sm">
                        {item.type}
                      </Badge>
                    </Td>
                    <Td className="text-muted">{item.target || '—'}</Td>
                    <Td className="text-muted">{item.actor}</Td>
                    <Td align="right">
                      <p className="text-sm text-navy-800">{formatDate(item.createdAt)}</p>
                      <p className="text-xs text-muted">
                        {formatTime(item.createdAt)} · {timeAgo(item.createdAt)}
                      </p>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>

            <Pagination
              page={pagination?.page || 1}
              pages={pagination?.pages || 1}
              total={pagination?.total || 0}
              limit={pagination?.limit || 12}
              onChange={setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}
