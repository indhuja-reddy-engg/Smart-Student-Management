import { useCallback, useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import Select from '../components/ui/Select';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { fetchAttendanceCourses, fetchRoster, markAttendance } from '../api/academics.api';
import { formatDate, formatPercent } from '../lib/format';
import { cn } from '../lib/cn';
import { CheckIcon } from '../components/icons';

const statuses = [
  { value: 'present', label: 'Present' },
  { value: 'late', label: 'Late' },
  { value: 'absent', label: 'Absent' },
];

const statusClass = {
  present: 'bg-emerald-700 text-paper border-emerald-700',
  late: 'bg-amber-600 text-paper border-amber-600',
  absent: 'bg-rose-700 text-paper border-rose-700',
};

/** Date input value in local time, so it matches the date shown above. */
const toInputDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

export default function AttendancePage() {
  const [course, setCourse] = useState('');
  const [date, setDate] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [saveError, setSaveError] = useState('');
  const [overrides, setOverrides] = useState({ key: '', statuses: {} });

  const load = useCallback(
    () => fetchRoster({ course: course || undefined, date: date || undefined }),
    [course, date]
  );

  const { data, loading, error, reload } = useApi(load);
  const courseList = useApi(useCallback(() => fetchAttendanceCourses(), []));

  const roster = data?.data;
  const sessionKey = roster ? `${roster.course.id}|${roster.date}` : '';

  const rows = useMemo(() => {
    if (!roster) return [];
    const saved = overrides.key === sessionKey ? overrides.statuses : {};

    return roster.rows.map((row) => ({
      ...row,
      status: saved[row.id] ?? row.status,
    }));
  }, [roster, overrides, sessionKey]);

  const summary = useMemo(() => {
    const present = rows.filter((row) => row.status === 'present').length;
    const late = rows.filter((row) => row.status === 'late').length;
    const absent = rows.filter((row) => row.status === 'absent').length;

    return {
      present,
      late,
      absent,
      unmarked: rows.length - present - late - absent,
      pct: rows.length ? Math.round(((present + late) / rows.length) * 1000) / 10 : 0,
    };
  }, [rows]);

  const changeStatus = async (row, status) => {
    if (!roster) return;
    setSavingId(row.id);
    setSaveError('');

    try {
      await markAttendance({
        studentId: row.id,
        courseId: roster.course.id,
        date: roster.date,
        status,
      });

      setOverrides((current) => ({
        key: sessionKey,
        statuses: {
          ...(current.key === sessionKey ? current.statuses : {}),
          [row.id]: status,
        },
      }));
    } catch (saveException) {
      setSaveError(saveException.message);
    } finally {
      setSavingId(null);
    }
  };

  const courseOptions = (courseList.data?.data || []).map((item) => ({
    value: item.id,
    label: `${item.code} · ${item.title}`,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Academic · Attendance"
        title="Attendance register"
        description="Pick a course and a date, then correct any record. Every change is saved to the database immediately."
      />

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_200px_auto]">
          <Select
            label="Course"
            value={course || roster?.course.id || ''}
            onChange={(event) => {
              setCourse(event.target.value);
              setDate('');
            }}
            options={courseOptions}
            disabled={courseList.loading}
          />

          <div>
            <label htmlFor="session-date" className="mb-1.5 block text-sm font-medium text-navy-800">
              Session date
            </label>
            <input
              id="session-date"
              type="date"
              value={date || toInputDate(roster?.date)}
              onChange={(event) => setDate(event.target.value)}
              className="h-[38px] w-full rounded-lg border border-line bg-paper px-3 text-sm text-ink shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div className="flex items-end">
            <Button variant="outline" onClick={reload} className="h-[38px]">
              Reload register
            </Button>
          </div>
        </div>
      </Card>

      {roster && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Attendance', value: formatPercent(summary.pct), tone: 'text-brand-800' },
            { label: 'Attended', value: summary.present + summary.late, tone: 'text-emerald-800' },
            { label: 'Absent', value: summary.absent, tone: 'text-rose-800' },
            { label: 'Not marked', value: summary.unmarked, tone: 'text-navy-800' },
          ].map((item) => (
            <Card key={item.label} className="px-5 py-4">
              <p className="eyebrow">{item.label}</p>
              <p className={cn('mt-2 font-display text-2xl font-semibold tabular', item.tone)}>
                {item.value}
              </p>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader
          action={
            roster && (
              <Badge variant="navy" size="sm">
                {roster.rows.length} students
              </Badge>
            )
          }
        >
          <CardTitle>{roster ? `${roster.course.code} · ${roster.course.title}` : 'Class register'}</CardTitle>
          <CardDescription>
            {roster
              ? `${formatDate(roster.date)} · ${roster.course.faculty}`
              : 'Choose a course to load the register'}
          </CardDescription>
        </CardHeader>

        {saveError && (
          <p className="mx-5 mt-4 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-700/15">
            Could not save that change: {saveError}
          </p>
        )}

        {loading && <LoadingState rows={8} />}
        {error && <ErrorState message={error} onRetry={reload} />}

        {!loading && !error && roster && (
          <Table>
            <THead>
              <Tr>
                <Th>Roll number</Th>
                <Th>Student</Th>
                <Th>Section</Th>
                <Th>Status</Th>
                <Th align="right">Mark attendance</Th>
              </Tr>
            </THead>
            <TBody>
              {rows.map((row) => (
                <Tr key={row.id}>
                  <Td className="font-medium text-navy-900 tabular">{row.rollNumber}</Td>
                  <Td>{row.name}</Td>
                  <Td className="text-muted">{row.section}</Td>
                  <Td>
                    {row.status ? (
                      <Badge
                        variant={
                          row.status === 'present'
                            ? 'success'
                            : row.status === 'late'
                              ? 'warning'
                              : 'danger'
                        }
                        size="sm"
                        dot
                      >
                        {row.status}
                      </Badge>
                    ) : (
                      <Badge variant="neutral" size="sm">
                        Not marked
                      </Badge>
                    )}
                  </Td>
                  <Td align="right">
                    <div className="inline-flex overflow-hidden rounded-md border border-line">
                      {statuses.map((status) => (
                        <button
                          key={status.value}
                          type="button"
                          onClick={() => changeStatus(row, status.value)}
                          disabled={savingId === row.id}
                          aria-pressed={row.status === status.value}
                          className={cn(
                            'px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60',
                            row.status === status.value
                              ? statusClass[status.value]
                              : 'bg-paper text-muted hover:bg-canvas'
                          )}
                        >
                          {savingId === row.id && row.status !== status.value ? (
                            <span className="inline-block h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" />
                          ) : (
                            status.label
                          )}
                        </button>
                      ))}
                    </div>
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        )}

        {!loading && !error && roster && rows.length === 0 && (
          <CardContent className="text-center text-sm text-muted">
            No students are enrolled in this course.
          </CardContent>
        )}
      </Card>

      <p className="flex items-center gap-1.5 text-xs text-muted">
        <CheckIcon size={14} />
        A saved record updates that student&apos;s attendance percentage on every page.
      </p>
    </div>
  );
}
