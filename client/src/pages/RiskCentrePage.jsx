import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import Select from '../components/ui/Select';
import Textarea from '../components/ui/Textarea';
import ProgressBar from '../components/ui/ProgressBar';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import useDebouncedValue from '../hooks/useDebouncedValue';
import { addIntervention, fetchRiskCentre } from '../api/features.api';
import { useToast } from '../context/toastStore';
import { formatPercent } from '../lib/format';
import { cn } from '../lib/cn';
import { SearchIcon, WarningIcon, ArrowUpRightIcon } from '../components/icons';

const bands = [
  { value: 'high', label: 'High risk', tone: 'danger' },
  { value: 'medium', label: 'Medium risk', tone: 'warning' },
  { value: 'low', label: 'Low risk', tone: 'success' },
];

const bandBadge = (band) =>
  band === 'high' ? 'danger' : band === 'medium' ? 'warning' : 'success';

const bandLabel = (band) =>
  band === 'high' ? 'High risk' : band === 'medium' ? 'Medium risk' : 'Low risk';

const emptyNote = { area: 'Attendance', note: '', recommendation: '' };

/**
 * The Academic Risk Centre. Every case shows the numbers that produced it and
 * the rule that matched, so nobody has to trust a black box.
 */
export default function RiskCentrePage() {
  const [band, setBand] = useState('');
  const [term, setTerm] = useState('');
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState(emptyNote);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const { success, error: toastError } = useToast();
  const query = useDebouncedValue(term, 300);

  const load = useCallback(() => fetchRiskCentre({ band, q: query }), [band, query]);
  const { data, loading, error, reload } = useApi(load);

  const centre = data?.data;
  const rules = centre?.rules;

  const submitNote = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');

    try {
      await addIntervention(target.id, { ...form, riskBand: target.band });
      success(`Intervention recorded for ${target.name}`);
      setTarget(null);
      setForm(emptyNote);
      reload();
    } catch (submitError) {
      setFormError(submitError.message);
      toastError(submitError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Academic · Monitoring"
        title="Academic risk centre"
        description="A rule-based classification from attendance, assessment marks and overdue work. Every case carries its reasons."
        actions={
          <div className="w-56">
            <Input
              type="search"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Name or roll number"
              icon={<SearchIcon size={16} />}
              aria-label="Search risk cases"
            />
          </div>
        }
      />

      {error && (
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      )}

      {loading && (
        <Card>
          <LoadingState rows={7} />
        </Card>
      )}

      {centre && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => setBand('')}
              className={cn(
                'rounded-card border bg-paper p-5 text-left shadow-card transition-colors hover:border-brand-300',
                band === '' ? 'border-brand-400' : 'border-line'
              )}
            >
              <p className="eyebrow">All students</p>
              <p className="mt-2 font-display text-3xl font-semibold text-navy-900 tabular">
                {centre.counts.total}
              </p>
              <p className="mt-1 text-xs text-muted">in the monitored register</p>
            </button>

            {bands.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setBand(item.value)}
                className={cn(
                  'rounded-card border bg-paper p-5 text-left shadow-card transition-colors hover:border-brand-300',
                  band === item.value ? 'border-brand-400' : 'border-line'
                )}
              >
                <p className="eyebrow">{item.label}</p>
                <p className="mt-2 font-display text-3xl font-semibold text-navy-900 tabular">
                  {centre.counts[item.value]}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {item.value === 'high'
                    ? 'below both thresholds'
                    : item.value === 'medium'
                      ? 'below one threshold, or overdue work'
                      : 'above both thresholds'}
                </p>
              </button>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>How the classification works</CardTitle>
              <CardDescription>
                One rule set, used by every screen. High risk needs both signals below
                their thresholds.
              </CardDescription>
            </CardHeader>
            <dl className="grid gap-x-6 px-5 py-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ['Attendance requirement', `${rules.attendanceThreshold}%`],
                ['Score requirement', `${rules.scoreThreshold}%`],
                ['Severe attendance line', `${rules.severeAttendance}%`],
                ['Overdue work that triggers review', `${rules.pendingAssignments} assignments`],
              ].map(([label, value]) => (
                <div key={label} className="border-b border-line/70 py-2.5">
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-navy-900 tabular">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card>
            <CardHeader
              action={
                <Badge variant="navy" size="sm">
                  {centre.students.length} shown
                </Badge>
              }
            >
              <CardTitle>
                {band ? bandLabel(band) : 'All monitored students'}
              </CardTitle>
              <CardDescription>
                Sorted with the most severe case first. Open a record to add an intervention.
              </CardDescription>
            </CardHeader>

            <Table>
              <THead>
                <Tr>
                  <Th>Student</Th>
                  <Th align="center">Attendance</Th>
                  <Th align="center">Score</Th>
                  <Th align="center">Overdue</Th>
                  <Th>Reasons</Th>
                  <Th align="center">Risk</Th>
                  <Th align="right">Action</Th>
                </Tr>
              </THead>
              <TBody>
                {centre.students.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center">
                      <p className="text-sm font-semibold text-navy-900">
                        No student matches this view
                      </p>
                      <p className="mt-1 text-sm text-muted">
                        Clear the search or choose another risk level.
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-4"
                        onClick={() => {
                          setBand('');
                          setTerm('');
                        }}
                      >
                        Clear filters
                      </Button>
                    </td>
                  </tr>
                )}

                {centre.students.map((student) => (
                  <Tr key={student.id}>
                    <Td>
                      <Link to={`/students/${student.id}`} className="block max-w-[200px]">
                        <span className="block truncate font-medium text-navy-900 hover:text-brand-700">
                          {student.name}
                        </span>
                        <span className="block text-xs text-muted">{student.rollNumber}</span>
                      </Link>
                    </Td>
                    <Td align="center">
                      <div className="inline-flex w-24 flex-col gap-1">
                        <ProgressBar
                          value={student.attendancePct}
                          tone={student.attendancePct < 75 ? 'danger' : 'success'}
                        />
                        <span className="text-xs font-semibold text-navy-800 tabular">
                          {formatPercent(student.attendancePct)}
                        </span>
                      </div>
                    </Td>
                    <Td align="center" className="tabular">
                      {formatPercent(student.averageScore)}
                    </Td>
                    <Td align="center" className="tabular">
                      {student.overdueAssignments}
                    </Td>
                    <Td className="max-w-[280px] whitespace-normal">
                      <div className="flex flex-wrap gap-1">
                        {(student.reasons.length > 0
                          ? student.reasons
                          : [{ code: 'none', label: 'On track', detail: 'Both signals above the line' }]
                        ).map((reason) => (
                          <span
                            key={reason.code}
                            title={reason.detail}
                            className={cn(
                              'rounded-full px-2 py-0.5 text-[11px] ring-1 ring-inset',
                              reason.code === 'none'
                                ? 'bg-emerald-50 text-emerald-800 ring-emerald-700/20'
                                : 'bg-sand/70 text-navy-800 ring-navy-700/10'
                            )}
                          >
                            {reason.label}
                          </span>
                        ))}
                      </div>
                    </Td>
                    <Td align="center">
                      <Badge variant={bandBadge(student.band)} size="sm" dot>
                        {student.riskScore}
                      </Badge>
                    </Td>
                    <Td align="right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setTarget(student);
                            setForm(emptyNote);
                            setFormError('');
                          }}
                        >
                          Record note
                        </Button>
                        <Link
                          to={`/students/${student.id}`}
                          aria-label={`Open ${student.name}`}
                          className="text-navy-300 hover:text-brand-700"
                        >
                          <ArrowUpRightIcon size={16} />
                        </Link>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </Card>

          <p className="flex items-start gap-2 text-xs text-muted">
            <WarningIcon size={14} className="mt-0.5 shrink-0" />
            This is a rule-based score, not a machine-learning model. A student can be
            above both thresholds and still need help; use the notes for that judgement.
          </p>
        </>
      )}

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={target ? `Intervention note · ${target.name}` : ''}
        description={
          target
            ? `${target.rollNumber} · risk score ${target.riskScore} · ${bandLabel(target.band)}`
            : ''
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button form="intervention-form" type="submit" loading={saving}>
              Save note
            </Button>
          </>
        }
      >
        <form id="intervention-form" onSubmit={submitNote} className="space-y-4">
          {target?.recommendations?.length > 0 && (
            <div className="rounded-md border border-line bg-canvas/60 px-3 py-2">
              <p className="eyebrow">Suggested actions</p>
              <ul className="mt-1 list-disc pl-4 text-xs text-navy-800">
                {target.recommendations.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          )}

          {formError && (
            <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {formError}
            </p>
          )}

          <Select
            label="Area"
            value={form.area}
            onChange={(event) => setForm({ ...form, area: event.target.value })}
            options={[
              { value: 'Attendance', label: 'Attendance' },
              { value: 'Assessment', label: 'Assessment' },
              { value: 'Assignment', label: 'Assignments' },
              { value: 'Wellbeing', label: 'Wellbeing' },
            ]}
          />

          <Textarea
            label="What did you observe?"
            value={form.note}
            onChange={(event) => setForm({ ...form, note: event.target.value })}
            rows={3}
            required
          />

          <Textarea
            label="Recommended action"
            value={form.recommendation}
            onChange={(event) => setForm({ ...form, recommendation: event.target.value })}
            rows={2}
          />
        </form>
      </Modal>
    </div>
  );
}
