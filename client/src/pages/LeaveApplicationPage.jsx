import { useCallback, useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Field from '../components/ui/Field';
import Modal from '../components/ui/Modal';
import { controlClasses } from '../components/ui/controlClasses';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr, TableEmpty } from '../components/ui/Table';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { useToast } from '../context/toastStore';
import {
  cancelLeaveApplication,
  downloadLeaveDocument,
  fetchMyLeaveApplications,
  submitLeaveApplication,
} from '../api/features.api';
import { formatDate, formatShortDate } from '../lib/format';
import { cn } from '../lib/cn';
import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  DownloadIcon,
  FileTextIcon,
  WarningIcon,
} from '../components/icons';

const LEAVE_TYPES = [
  { value: 'medical', label: 'Medical' },
  { value: 'personal', label: 'Personal' },
  { value: 'emergency', label: 'Emergency' },
  { value: 'other', label: 'Other' },
];

const TYPE_LABEL = Object.fromEntries(LEAVE_TYPES.map((item) => [item.value, item.label]));

const STATUS = {
  pending: { label: 'Pending', variant: 'warning' },
  approved: { label: 'Approved', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'danger' },
  cancelled: { label: 'Cancelled', variant: 'neutral' },
};

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];

const emptyForm = { leaveType: '', startDate: '', endDate: '', reason: '' };

/** Days between two date inputs, both days included. */
function dayCount(start, end) {
  if (!start || !end) return 0;
  const from = Date.parse(`${start}T00:00:00Z`);
  const to = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to) || to < from) return 0;
  return Math.round((to - from) / 86400000) + 1;
}

const fileSize = (bytes) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('The file could not be read'));
    reader.readAsDataURL(file);
  });
}

function StatusBadge({ status }) {
  const entry = STATUS[status] || STATUS.pending;
  return (
    <Badge variant={entry.variant} size="sm" dot>
      {entry.label}
    </Badge>
  );
}

/** Leave requests for the signed-in student. */
export default function LeaveApplicationPage() {
  const load = useCallback(() => fetchMyLeaveApplications(), []);
  const { data, loading, error, reload } = useApi(load);
  const { success, error: toastError } = useToast();

  const [form, setForm] = useState(emptyForm);
  const [attachment, setAttachment] = useState(null);
  const [errors, setErrors] = useState({});
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [filters, setFilters] = useState({ status: '', q: '' });
  const [selected, setSelected] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [busy, setBusy] = useState(false);

  const applications = data?.data?.applications || [];
  const summary = data?.data?.summary || { total: 0, pending: 0, approved: 0, rejected: 0, cancelled: 0 };
  const days = dayCount(form.startDate, form.endDate);

  const visible = useMemo(() => {
    const term = filters.q.trim().toLowerCase();
    return applications.filter((row) => {
      if (filters.status && row.status !== filters.status) return false;
      if (!term) return true;
      return (
        row.applicationId.toLowerCase().includes(term) ||
        row.reason.toLowerCase().includes(term) ||
        TYPE_LABEL[row.leaveType].toLowerCase().includes(term)
      );
    });
  }, [applications, filters]);

  const filtersActive = Object.values(filters).some(Boolean);

  const update = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const onFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setErrors((current) => ({ ...current, document: 'Attach a PDF, PNG or JPEG file' }));
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setErrors((current) => ({ ...current, document: 'The file must be 2 MB or smaller' }));
      return;
    }

    try {
      const base64 = await readFile(file);
      setAttachment({ name: file.name, type: file.type, size: file.size, data: base64 });
      setErrors((current) => ({ ...current, document: undefined }));
    } catch (readError) {
      setErrors((current) => ({ ...current, document: readError.message }));
    }
  };

  const validate = () => {
    const next = {};

    if (!form.leaveType) next.leaveType = 'Choose a leave type';
    if (!form.startDate) next.startDate = 'Choose a start date';
    if (!form.endDate) next.endDate = 'Choose an end date';
    if (form.startDate && form.endDate === '') next.endDate = 'Choose an end date';
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      next.endDate = 'The end date must be on or after the start date';
    }
    if (form.reason.trim().length < 10) next.reason = 'Write at least 10 characters';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const askToSubmit = (event) => {
    event.preventDefault();
    if (validate()) setConfirming(true);
  };

  const resetForm = () => {
    setForm(emptyForm);
    setAttachment(null);
    setErrors({});
  };

  const confirmSubmit = async () => {
    setSubmitting(true);

    try {
      const response = await submitLeaveApplication({
        leaveType: form.leaveType,
        startDate: form.startDate,
        endDate: form.endDate,
        reason: form.reason.trim(),
        document: attachment
          ? { name: attachment.name, mimeType: attachment.type, data: attachment.data }
          : undefined,
      });

      success(response.message || 'Application submitted.');
      setConfirming(false);
      resetForm();
      reload();
    } catch (submitError) {
      toastError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelling) return;
    setBusy(true);

    try {
      const response = await cancelLeaveApplication(cancelling.id);
      success(response.message || 'Application cancelled.');
      setCancelling(null);
      setSelected(null);
      reload();
    } catch (cancelError) {
      toastError(cancelError.message);
    } finally {
      setBusy(false);
    }
  };

  const downloadDocument = async (row) => {
    try {
      await downloadLeaveDocument(row.id, row.document?.name);
    } catch (downloadError) {
      toastError(downloadError.message);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Student services · Leave"
        title="Leave application"
        description="Apply for leave, follow the review, and keep every application in one place."
        actions={
          <Button variant="outline" size="sm" onClick={reload}>
            Refresh
          </Button>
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

      {!loading && !error && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total applications"
              value={summary.total}
              hint={`${summary.cancelled} cancelled`}
              icon={<FileTextIcon size={16} />}
              tone="navy"
            />
            <StatCard
              label="Pending"
              value={summary.pending}
              hint="waiting for review"
              icon={<ClockIcon size={16} />}
              tone={summary.pending > 0 ? 'warning' : 'success'}
            />
            <StatCard
              label="Approved"
              value={summary.approved}
              hint="accepted by the office"
              icon={<CheckIcon size={16} />}
              tone="success"
            />
            <StatCard
              label="Rejected"
              value={summary.rejected}
              hint="check the remarks"
              icon={<WarningIcon size={16} />}
              tone={summary.rejected > 0 ? 'danger' : 'brand'}
            />
          </div>

          <Card>
            <CardHeader
              action={
                <Badge variant="navy" size="sm">
                  Reviewed by faculty or admin
                </Badge>
              }
            >
              <CardTitle>Apply for leave</CardTitle>
              <CardDescription>
                A new request always starts as pending. Check the dates before you submit.
              </CardDescription>
            </CardHeader>

            <form onSubmit={askToSubmit} className="grid gap-4 px-5 py-5 sm:grid-cols-2 xl:grid-cols-3">
              <Select
                label="Leave type"
                required
                placeholder="Choose a type"
                options={LEAVE_TYPES}
                value={form.leaveType}
                error={errors.leaveType}
                onChange={(event) => update('leaveType', event.target.value)}
              />
              <Input
                label="Start date"
                type="date"
                required
                value={form.startDate}
                error={errors.startDate}
                onChange={(event) => update('startDate', event.target.value)}
              />
              <Input
                label="End date"
                type="date"
                required
                min={form.startDate || undefined}
                value={form.endDate}
                error={errors.endDate}
                onChange={(event) => update('endDate', event.target.value)}
              />

              <Input
                label="Number of leave days"
                value={days ? `${days} day${days === 1 ? '' : 's'}` : '—'}
                readOnly
                disabled
                hint="Calculated from the two dates, both days included"
              />

              <Field
                label="Supporting document"
                hint="PDF, PNG or JPEG up to 2 MB. Optional."
                error={errors.document}
              >
                {attachment ? (
                  <div className="flex items-center gap-2 rounded-lg border border-line bg-canvas/50 px-3 py-2">
                    <FileTextIcon size={16} className="shrink-0 text-brand-700" />
                    <span className="min-w-0 flex-1 truncate text-sm text-navy-900">
                      {attachment.name}
                    </span>
                    <span className="shrink-0 text-xs text-muted">{fileSize(attachment.size)}</span>
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      aria-label="Remove the attached file"
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted hover:bg-navy-100/70 hover:text-ink"
                    >
                      <CloseIcon size={14} />
                    </button>
                  </div>
                ) : (
                  <input
                    type="file"
                    accept=".pdf,image/png,image/jpeg"
                    onChange={onFile}
                    className={cn(
                      controlClasses(Boolean(errors.document)),
                      'file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-brand-800 hover:file:bg-brand-100'
                    )}
                  />
                )}
              </Field>

              <Field
                label="Reason for leave"
                required
                error={errors.reason}
                hint="10 to 1000 characters"
                className="sm:col-span-2 xl:col-span-1"
              >
                <textarea
                  rows={4}
                  value={form.reason}
                  maxLength={1000}
                  onChange={(event) => update('reason', event.target.value)}
                  placeholder="Explain why you need this leave."
                  className={cn(controlClasses(Boolean(errors.reason)), 'resize-y')}
                />
              </Field>

              <div className="flex flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-3">
                <Button type="submit" leftIcon={<FileTextIcon size={16} />}>
                  Submit application
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={resetForm}
                  disabled={!form.leaveType && !form.startDate && !form.endDate && !form.reason}
                >
                  Clear form
                </Button>
                <span className="text-xs text-muted">
                  Nothing is approved on its own. A faculty member or the academic office reviews it.
                </span>
              </div>
            </form>
          </Card>

          <Card>
            <CardHeader
              action={
                <Badge variant="neutral" size="sm">
                  {visible.length} of {applications.length}
                </Badge>
              }
            >
              <CardTitle>Application history</CardTitle>
              <CardDescription>Every request, newest first</CardDescription>
            </CardHeader>

            <div className="grid gap-3 border-b border-line/80 px-5 py-4 sm:grid-cols-2 xl:grid-cols-4">
              <Input
                label="Search"
                placeholder="Application ID, type or reason"
                value={filters.q}
                onChange={(event) => setFilters({ ...filters, q: event.target.value })}
                wrapperClassName="sm:col-span-2"
              />
              <Select
                label="Status"
                placeholder="All statuses"
                options={Object.entries(STATUS).map(([value, entry]) => ({
                  value,
                  label: entry.label,
                }))}
                value={filters.status}
                onChange={(event) => setFilters({ ...filters, status: event.target.value })}
              />
              <div className="flex items-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFilters({ status: '', q: '' })}
                  disabled={!filtersActive}
                >
                  Reset filters
                </Button>
              </div>
            </div>

            {applications.length === 0 ? (
              <EmptyState
                icon={<FileTextIcon />}
                title="No leave applications yet"
                description="Your first application will appear here with its ID and status."
              />
            ) : (
              <Table>
                <THead>
                  <Tr>
                    <Th>Application ID</Th>
                    <Th>Leave dates</Th>
                    <Th align="center">Days</Th>
                    <Th>Type</Th>
                    <Th>Submitted</Th>
                    <Th>Status</Th>
                    <Th>Remarks</Th>
                    <Th align="right">Actions</Th>
                  </Tr>
                </THead>
                <TBody>
                  {visible.length === 0 && (
                    <TableEmpty colSpan={8}>No application matches these filters.</TableEmpty>
                  )}
                  {visible.map((row) => (
                    <Tr key={row.id}>
                      <Td>
                        <span className="font-mono text-xs font-semibold text-navy-900">
                          {row.applicationId}
                        </span>
                      </Td>
                      <Td className="tabular">
                        {formatShortDate(row.startDate)} – {formatShortDate(row.endDate)}
                      </Td>
                      <Td align="center" className="tabular">
                        {row.days}
                      </Td>
                      <Td>{TYPE_LABEL[row.leaveType] || row.leaveType}</Td>
                      <Td className="text-muted">{formatDate(row.submittedAt)}</Td>
                      <Td>
                        <StatusBadge status={row.status} />
                      </Td>
                      <Td className="max-w-[220px] truncate text-xs text-muted">
                        {row.remarks || '—'}
                      </Td>
                      <Td align="right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setSelected(row)}>
                            View
                          </Button>
                          {row.status === 'pending' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                              onClick={() => setCancelling(row)}
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            )}

            {data?.data?.summary?.total > 0 && (
              <p className="border-t border-line px-5 py-3 text-xs text-muted">
                Pending applications stay open until a reviewer approves or rejects them. You can
                cancel a pending application at any time.
              </p>
            )}
          </Card>
        </>
      )}

      {/* Confirm before submitting */}
      <Modal
        open={confirming}
        onClose={() => (submitting ? null : setConfirming(false))}
        title="Submit this leave application?"
        description="Check the details. You cannot edit a request after you submit it."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={submitting}>
              Go back
            </Button>
            <Button onClick={confirmSubmit} loading={submitting}>
              Submit application
            </Button>
          </>
        }
      >
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {[
            { label: 'Leave type', value: TYPE_LABEL[form.leaveType] || '—' },
            { label: 'Number of days', value: `${days} day${days === 1 ? '' : 's'}` },
            { label: 'From', value: formatDate(form.startDate) },
            { label: 'To', value: formatDate(form.endDate) },
            {
              label: 'Document',
              value: attachment ? `${attachment.name} (${fileSize(attachment.size)})` : 'Not attached',
            },
          ].map((row) => (
            <div key={row.label}>
              <dt className="eyebrow">{row.label}</dt>
              <dd className="mt-0.5 text-sm text-navy-900">{row.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 rounded-md border border-line bg-canvas/50 px-4 py-3">
          <p className="eyebrow">Reason</p>
          <p className="mt-1 whitespace-pre-line text-sm text-navy-900">{form.reason.trim()}</p>
        </div>

        <p className="mt-3 text-xs text-muted">
          Your request will be marked pending until a reviewer acts on it.
        </p>
      </Modal>

      {/* Application details */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Application ${selected.applicationId}` : ''}
        description={
          selected
            ? `${TYPE_LABEL[selected.leaveType]} leave · ${selected.days} day${
                selected.days === 1 ? '' : 's'
              }`
            : ''
        }
        size="lg"
        footer={
          <>
            {selected?.document && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<DownloadIcon size={15} />}
                onClick={() => downloadDocument(selected)}
              >
                Download document
              </Button>
            )}
            {selected?.status === 'pending' && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setCancelling(selected);
                }}
              >
                Cancel application
              </Button>
            )}
            <Button variant="ghost" onClick={() => setSelected(null)}>
              Close
            </Button>
          </>
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.status} />
              <Badge variant="neutral" size="sm">
                Submitted {formatDate(selected.submittedAt)}
              </Badge>
              {selected.isSample && (
                <Badge variant="warning" size="sm">
                  Sample record
                </Badge>
              )}
            </div>

            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {[
                { label: 'Leave type', value: TYPE_LABEL[selected.leaveType] },
                { label: 'Number of days', value: `${selected.days} day${selected.days === 1 ? '' : 's'}` },
                { label: 'From', value: formatDate(selected.startDate) },
                { label: 'To', value: formatDate(selected.endDate) },
                { label: 'Reviewed by', value: selected.reviewedByName || 'Not reviewed yet' },
                {
                  label: 'Reviewed on',
                  value: selected.reviewedAt ? formatDate(selected.reviewedAt) : '—',
                },
                {
                  label: 'Supporting document',
                  value: selected.document
                    ? `${selected.document.name} (${fileSize(selected.document.size)})`
                    : 'Not attached',
                },
              ].map((row) => (
                <div key={row.label}>
                  <dt className="eyebrow">{row.label}</dt>
                  <dd className="mt-0.5 text-sm text-navy-900">{row.value}</dd>
                </div>
              ))}
            </dl>

            <div className="rounded-md border border-line bg-canvas/50 px-4 py-3">
              <p className="eyebrow">Reason</p>
              <p className="mt-1 whitespace-pre-line text-sm text-navy-900">{selected.reason}</p>
            </div>

            <div className="rounded-md border border-line px-4 py-3">
              <p className="eyebrow">Faculty / admin remarks</p>
              <p className="mt-1 text-sm text-navy-900">
                {selected.remarks || 'No remark has been added yet.'}
              </p>
            </div>

            {selected.timeline.length > 0 && (
              <div>
                <p className="eyebrow">History</p>
                <ol className="mt-2 space-y-3">
                  {selected.timeline.map((item, index) => (
                    <li key={`${item.action}-${index}`} className="flex gap-3">
                      <span className="relative mt-1 flex h-2.5 w-2.5 shrink-0 rounded-full bg-brand-500 ring-4 ring-brand-50" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium capitalize text-navy-900">
                          {item.action}
                          {item.byName ? ` · ${item.byName}` : ''}
                        </p>
                        <p className="text-xs text-muted">
                          {formatDate(item.at)}
                          {item.note ? ` · ${item.note}` : ''}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Confirm before cancelling */}
      <Modal
        open={Boolean(cancelling)}
        onClose={() => (busy ? null : setCancelling(null))}
        title="Cancel this application?"
        description={
          cancelling
            ? `Application ${cancelling.applicationId} will be marked cancelled. This cannot be undone.`
            : ''
        }
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelling(null)} disabled={busy}>
              Keep it
            </Button>
            <Button variant="danger" onClick={confirmCancel} loading={busy}>
              Cancel application
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <CalendarIcon size={18} className="mt-0.5 shrink-0" />
          <p>
            {cancelling
              ? `${formatDate(cancelling.startDate)} to ${formatDate(cancelling.endDate)} · ${
                  TYPE_LABEL[cancelling.leaveType]
                } leave`
              : ''}
          </p>
        </div>
      </Modal>
    </div>
  );
}
